import { type ApiError, parcelQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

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

/** 관리자 홈 보관 현황 — `GET /parcel?status=ARRIVED` 를 보관 목록·요약 수로 바꿔 돌려준다. */
export function useAdminParcelOverview(): UseAdminParcelOverviewResult {
  const now = useNow(NOW_INTERVAL_MS);
  // 켜 둔 채로 기기 시계를 바꿔도 앱에 돌아오면 서버 경과 시간으로 다시 맞춘다.
  const query = useQuery({
    ...parcelQueries.adminList({ status: 'ARRIVED' }),
    refetchOnWindowFocus: 'always',
  });
  const { data, dataUpdatedAt } = query;
  // 경과 시간은 응답을 받은 시각부터 세야 해서 select 대신 여기서 바꾼다 (select 는 받은 시각을 모른다).
  const overview = useMemo(
    () => data && toAdminParcelOverview(data, now, dataUpdatedAt),
    [data, dataUpdatedAt, now],
  );

  return {
    overview,
    dataUpdatedAt,
    isPending: query.isPending,
    isRefetching: query.isRefetching,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: query.refetch,
  };
}
