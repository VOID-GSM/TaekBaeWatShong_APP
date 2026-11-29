import { useAssignParcelZoneMutation } from '@taekbae/api';
import type { Zone } from '@taekbae/types';
import { useCallback } from 'react';

export interface UseAssignParcelZoneResult {
  /** 구역을 배정한다. 성공하면 true, 실패하면 false (실패 문구는 `error`). 예외를 던지지 않는다. */
  assign: (parcelId: number, zone: Zone) => Promise<boolean>;
  /** 배정 요청 중인 택배 ID. 요청 중이 아니면 null. */
  pendingParcelId: number | null;
  /** 마지막 배정 실패 문구. 다음 배정을 시작하면 지워진다. */
  error: string | null;
}

/** 보관 구역 배정 — `PATCH /parcel/{parcelId}/zone`. 성공하면 택배 쿼리 전체를 다시 불러온다. */
export function useAssignParcelZone(): UseAssignParcelZoneResult {
  const { mutateAsync, isPending, variables, error } = useAssignParcelZoneMutation();

  const assign = useCallback(
    (parcelId: number, zone: Zone) =>
      mutateAsync({ parcelId, zone }).then(
        () => true,
        // 실패는 mutation 의 error 로 화면에 보여 주므로 여기서는 삼킨다.
        () => false,
      ),
    [mutateAsync],
  );

  return {
    assign,
    pendingParcelId: isPending ? (variables?.parcelId ?? null) : null,
    error: error?.message ?? null,
  };
}
