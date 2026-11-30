import { type ApiError, parcelQueries } from '@taekbae/api';
import type { ParcelZoneGroup } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useNow } from '@/shared/hooks';

import { type AdminParcelOverview, toAdminParcelOverview } from './parcel-overview';

/** 방치 시간 표시는 분 단위라 1분마다 다시 계산한다. */
const NOW_INTERVAL_MS = 60_000;

export interface UseAdminParcelOverviewResult {
  /** 아직 데이터가 없으면 undefined (요청 중이거나 첫 요청이 실패한 상태). */
  overview: AdminParcelOverview | undefined;
  /** 현황을 마지막으로 받은 시각(ms). 아직 받지 못했으면 0. */
  dataUpdatedAt: number;
  isPending: boolean;
  isRefetching: boolean;
  error: ApiError | null;
  refetch: () => Promise<unknown>;
}

/** 관리자 홈 보관 현황 — `GET /parcel/zone` 을 구역별 현황·요약 수로 바꿔 돌려준다. */
export function useAdminParcelOverview(): UseAdminParcelOverviewResult {
  const now = useNow(NOW_INTERVAL_MS);
  const select = useCallback(
    (groups: ParcelZoneGroup[]) => toAdminParcelOverview(groups, now),
    [now],
  );
  const query = useQuery({ ...parcelQueries.adminZones(), select });

  return {
    overview: query.data,
    dataUpdatedAt: query.dataUpdatedAt,
    isPending: query.isPending,
    isRefetching: query.isRefetching,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: query.refetch,
  };
}
