import type { Zone } from '@taekbae/types';
import { useCallback } from 'react';

import type { StoredParcel } from '@/entities/parcel';

import { useAssignedZonesStore } from './assigned-zones-store';

export interface UseAssignedZonesResult {
  /** 택배의 보관 구역. 방금 배정했으면 목록을 다시 받기 전에도 그 구역을 돌려준다. 미배정이면 null. */
  zoneOf: (parcel: Pick<StoredParcel, 'id' | 'zone'>) => string | null;
  /** 배정에 성공한 구역을 기억한다. */
  markAssigned: (parcelId: number, zone: Zone) => void;
}

/**
 * 배정에 성공한 구역을 무효화한 목록이 다시 올 때까지 먼저 보여 줘, 같은 택배를 또 배정하지 못하게 한다
 * (다시 배정하면 서버가 주인에게 구역 배정 알림을 한 번 더 보낸다). 그 뒤에 받은 목록은 서버 값을 그대로 따른다.
 *
 * @param dataUpdatedAt 목록을 마지막으로 받은 시각(ms)
 */
export function useAssignedZones(dataUpdatedAt: number): UseAssignedZonesResult {
  const assigned = useAssignedZonesStore((state) => state.assigned);
  const mark = useAssignedZonesStore((state) => state.mark);

  const zoneOf = useCallback(
    ({ id, zone }: Pick<StoredParcel, 'id' | 'zone'>) => {
      const recent = assigned.get(id);
      return recent !== undefined && recent.at >= dataUpdatedAt ? recent.zone : zone;
    },
    [assigned, dataUpdatedAt],
  );

  const markAssigned = useCallback(
    (parcelId: number, zone: Zone) => mark(parcelId, zone, dataUpdatedAt),
    [mark, dataUpdatedAt],
  );

  return { zoneOf, markAssigned };
}
