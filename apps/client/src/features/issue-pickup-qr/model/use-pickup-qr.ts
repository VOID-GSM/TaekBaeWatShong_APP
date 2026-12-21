import { type ApiError, useCreateDriverQrMutation } from '@taekbae/api';
import type { DriverQr } from '@taekbae/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { pickupQrQuery, savePickupQr } from '../api/pickup-qr-storage';

export interface PickupQrOwner {
  userId: number;
  /** QR 주인 이름. 발급 요청의 `driverName` 으로 보낸다. */
  name: string;
  /** 역할 라벨(학생·선생님). 발급 요청의 `deliveryCompany` 로 보낸다. */
  roleLabel: string;
}

export interface UsePickupQrResult {
  /** 이 계정의 수령 QR. 아직 발급하지 않았으면 undefined. */
  qr: DriverQr | undefined;
  /** 기기에 저장된 QR 을 읽는 중 */
  isLoading: boolean;
  /** QR 을 발급해 저장한다. 이미 있으면 아무것도 하지 않는다(계정당 하나). */
  issue: () => Promise<void>;
  isIssuing: boolean;
  error: ApiError | null;
}

/**
 * 택배함 스캐너에 보여 줄 내 수령 QR.
 * 택배기사 QR 발급 API(`POST /qr`)를 학생도 쓰도록 바뀌는 것을 전제로 한다.
 * 서버는 부를 때마다 새 QR 을 만들어, 한 번만 발급하고 이 기기에 저장해 계속 쓴다.
 */
export function usePickupQr({ userId, name, roleLabel }: PickupQrOwner): UsePickupQrResult {
  const queryClient = useQueryClient();
  const stored = useQuery(pickupQrQuery(userId));
  const { mutateAsync, isPending, error } = useCreateDriverQrMutation();
  const qr = stored.data ?? undefined;

  const issue = useCallback(async () => {
    if (qr || isPending) return;
    // 서버는 기사 이름·택배사를 필수로 받는다 — 학생 이름과 역할을 채워 보낸다(백엔드 반영 시 확정).
    // 실패 메시지는 error 로 보여 준다.
    const issued = await mutateAsync({ driverName: name, deliveryCompany: roleLabel }).catch(
      () => undefined,
    );
    if (!issued) return;
    queryClient.setQueryData(pickupQrQuery(userId).queryKey, issued);
    // 저장에 실패해도 지금 화면에는 보여 준다 — 앱을 다시 켜면 새로 발급받아야 한다.
    await savePickupQr(userId, issued).catch(() => undefined);
  }, [isPending, mutateAsync, name, qr, queryClient, roleLabel, userId]);

  return { qr, isLoading: stored.isPending, issue, isIssuing: isPending, error };
}
