import type { Zone } from '@taekbae/types';
import { useState } from 'react';

import { useAssignParcelZone } from './use-assign-parcel-zone';

export interface UseZoneAssignmentResult {
  /** 구역 선택을 펼친 택배 ID. */
  openParcelId: number | null;
  /** 배정 요청 중인 택배 ID. */
  pendingParcelId: number | null;
  /** 요청 중인 구역. 끝나면(실패 포함) 비운다. */
  pickedZone: Zone | undefined;
  /** 펼친 택배의 마지막 배정 실패 문구. */
  error: string | null;
  toggle: (parcelId: number) => void;
  select: (parcelId: number, zone: Zone) => Promise<void>;
}

/** 목록에서 구역 선택을 펼치고 배정하는 상태. 배정은 한 번에 하나만 한다. */
export function useZoneAssignment(
  onAssigned: (parcelId: number, zone: Zone) => void,
): UseZoneAssignmentResult {
  const { assign, pendingParcelId, error } = useAssignParcelZone();
  const [openParcelId, setOpenParcelId] = useState<number | null>(null);
  const [pickedZone, setPickedZone] = useState<Zone | undefined>(undefined);
  const [failedParcelId, setFailedParcelId] = useState<number | null>(null);

  const toggle = (parcelId: number) => {
    setPickedZone(undefined);
    setFailedParcelId(null);
    setOpenParcelId((current) => (current === parcelId ? null : parcelId));
  };

  const select = async (parcelId: number, zone: Zone) => {
    const request = assign(parcelId, zone);
    // 이미 배정 중이라 막힌 호출 — 실패가 아니므로 진행 중인 배정의 표시를 건드리지 않는다.
    if (request === null) return;

    setPickedZone(zone);
    setFailedParcelId(null);
    const ok = await request;
    // 실패했을 때도 선택을 풀어, 그 구역으로 배정된 것처럼 보이지 않게 한다.
    setPickedZone(undefined);
    if (ok) {
      onAssigned(parcelId, zone);
      setOpenParcelId(null);
    } else {
      setFailedParcelId(parcelId);
    }
  };

  return {
    openParcelId,
    pendingParcelId,
    pickedZone,
    error: failedParcelId !== null && failedParcelId === openParcelId ? error : null,
    toggle,
    select,
  };
}
