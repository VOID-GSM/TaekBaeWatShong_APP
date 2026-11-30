import { useCallback, useState } from 'react';

import type { AdminParcelOverview, StoredParcel } from '@/entities/parcel';

export interface UseUnassignedParcelsResult {
  /** 방금 배정한 택배를 뺀 미배정 목록. 현황이 아직 없으면 undefined. */
  parcels: StoredParcel[] | undefined;
  /** 숨긴 택배를 뺀 미배정 수. 현황이 아직 없으면 undefined. */
  count: number | undefined;
  /** 배정에 성공한 택배를 다음 목록이 올 때까지 숨긴다. */
  markAssigned: (parcelId: number) => void;
}

/**
 * 구역 미배정 목록. 배정에 성공한 택배는 무효화한 목록이 다시 올 때까지 숨겨, 같은 택배를 또 배정하지 못하게 한다
 * (다시 배정하면 서버가 주인에게 구역 배정 알림을 한 번 더 보낸다). 그 뒤에 받은 목록은 서버 값을 그대로 따른다.
 *
 * @param dataUpdatedAt 현황을 마지막으로 받은 시각(ms)
 */
export function useUnassignedParcels(
  overview: AdminParcelOverview | undefined,
  dataUpdatedAt: number,
): UseUnassignedParcelsResult {
  // 배정에 성공한 택배 ID → 그 시각(ms)
  const [assignedAtById, setAssignedAtById] = useState<ReadonlyMap<number, number>>(
    () => new Map(),
  );

  const markAssigned = useCallback(
    (parcelId: number) => {
      setAssignedAtById((current) => {
        // 그 뒤에 목록을 받아 더는 숨기지 않는 항목은 쌓이지 않게 정리한다.
        const hidden = [...current].filter(([, assignedAt]) => assignedAt >= dataUpdatedAt);
        return new Map(hidden).set(parcelId, Date.now());
      });
    },
    [dataUpdatedAt],
  );

  if (overview === undefined) return { parcels: undefined, count: undefined, markAssigned };

  const all = overview.unassigned.parcels;
  const parcels = all.filter((parcel) => (assignedAtById.get(parcel.id) ?? -1) < dataUpdatedAt);
  return {
    parcels,
    // 숨긴 행 수만큼 빼서 제목·요약 수가 목록과 맞게 한다. 재조회가 오면 서버 수와 같아진다.
    count: Math.max(0, overview.unassignedCount - (all.length - parcels.length)),
    markAssigned,
  };
}
