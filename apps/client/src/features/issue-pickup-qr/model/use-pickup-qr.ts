import { type ApiError, parcelQueries } from '@taekbae/api';
import type { ParcelClaimQr } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { useNow } from '@/shared/hooks';

import { removeLegacyPickupQr } from '../api/legacy-pickup-qr';

export interface UsePickupQrOptions {
  userId: number;
  /** 화면이 보이는 동안만 발급·재발급한다. 다른 탭에 있거나 앱이 백그라운드면 멈춘다. */
  enabled: boolean;
  /**
   * 바뀌면 QR 을 새로 받는다. 키오스크가 찍은 QR 은 바로 폐기되므로, 회수가 생겼을 때 다른 값을 넘긴다.
   * undefined 에서 처음 값이 들어올 때는 새로 받지 않는다(첫 로딩).
   */
  refreshKey?: string;
}

export interface UsePickupQrResult {
  /** 지금 키오스크에 보여 줄 수 있는 QR. 받는 중이거나 만료됐으면 undefined. */
  qr: ParcelClaimQr | undefined;
  /** 발급 요청 중(첫 발급·재발급 모두) */
  isFetching: boolean;
  /** 마지막 발급이 실패했으면 그 에러. 이전 QR 이 아직 유효하면 qr 도 함께 있다. */
  error: ApiError | null;
  /** 지금 바로 새 QR 을 받는다(이전 QR 은 서버에서 바로 무효가 된다). */
  refresh: () => void;
}

/**
 * 택배함 키오스크에 보여 줄 내 수령 QR(`POST /parcel/claim-qr`).
 * 서버 QR 은 5분 뒤 만료되고 한 번 찍히면 폐기되므로 저장하지 않고 계속 새로 받는다.
 * - 화면이 보이면 발급받고, 만료 30초 전마다 다시 받는다(`parcelQueries.claimQr`).
 * - 앱이 백그라운드였다가 돌아왔을 때 만료가 가까우면 바로 다시 받는다.
 * - 회수가 생기면(`refreshKey`) 찍혀서 폐기된 QR 대신 새 QR 을 받는다.
 * - 다시 받지 못한 채 만료되면 QR 을 내린다 — 쓸 수 없는 QR 을 보여 주지 않는다.
 */
export function usePickupQr({
  userId,
  enabled,
  refreshKey,
}: UsePickupQrOptions): UsePickupQrResult {
  const { data, dataUpdatedAt, error, isFetching, refetch } = useQuery({
    ...parcelQueries.claimQr(),
    enabled,
  });

  useEffect(() => {
    void removeLegacyPickupQr(userId).catch(() => undefined);
  }, [userId]);

  const previousKey = useRef(refreshKey);
  useEffect(() => {
    // 화면이 가려진 동안의 변화는 기억하지 않고 뒀다가, 다시 보일 때 비교해 새로 받는다.
    if (!enabled) return;
    const previous = previousKey.current;
    previousKey.current = refreshKey;
    if (previous === undefined || previous === refreshKey) return;
    void refetch();
  }, [enabled, refetch, refreshKey]);

  // 만료 여부는 받은 시각 + 서버가 준 남은 시간으로만 판단한다(기기 시계가 틀려도 상관없다).
  const now = useNow(1000, enabled && data !== undefined);
  const expiresAt = data ? dataUpdatedAt + data.expiresInSeconds * 1000 : 0;
  const qr = data && now.getTime() < expiresAt ? data : undefined;

  const refresh = useCallback(() => void refetch(), [refetch]);

  return { qr, isFetching, error, refresh };
}
