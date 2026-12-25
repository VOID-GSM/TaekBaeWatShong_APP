import { type ApiError, parcelQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useNow } from '@/shared/hooks';

import type { Parcel } from './parcel';
import { toParcelCards } from './parcel-card';

/** 도착 후 경과 시간이 분 단위라 1분마다 다시 계산한다. */
const NOW_INTERVAL_MS = 60_000;

export interface UseDelegatedParcelsOptions {
  /** 이 간격(ms)마다 다시 불러온다. 회수 화면을 보고 있는 동안만 켠다. false 면 끈다. */
  pollInterval?: number | false;
}

export interface UseDelegatedParcelsResult {
  /** 아직 데이터가 없으면 undefined (요청 중이거나 첫 요청이 실패한 상태). */
  parcels: Parcel[] | undefined;
  error: ApiError | null;
  refetch: () => Promise<unknown>;
}

/** 내가 대리 수령을 부탁받은 택배 — `GET /parcel/delegated`. 수령이 끝났거나 지정이 풀리면 목록에서 빠진다. */
export function useDelegatedParcels({
  pollInterval = false,
}: UseDelegatedParcelsOptions = {}): UseDelegatedParcelsResult {
  const now = useNow(NOW_INTERVAL_MS);
  // 주인이 언제든 지정을 바꾸거나 해제할 수 있어, 화면을 열 때마다 새로 받는다.
  const query = useQuery({
    ...parcelQueries.delegated(),
    refetchInterval: pollInterval,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  const { data, dataUpdatedAt, refetch } = query;
  const parcels = useMemo(
    () => data && toParcelCards(data, now, dataUpdatedAt),
    [data, dataUpdatedAt, now],
  );

  return {
    parcels,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: () => refetch(),
  };
}
