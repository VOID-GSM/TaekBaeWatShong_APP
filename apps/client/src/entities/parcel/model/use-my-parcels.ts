import { type ApiError, parcelQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useNow } from '@/shared/hooks';

import type { Parcel, ParcelSummary } from './parcel';
import { summarizeParcels, toParcelCards } from './parcel-card';

/** 도착 후 경과 시간이 분 단위라 1분마다 다시 계산한다. */
const NOW_INTERVAL_MS = 60_000;

export interface UseMyParcelsResult {
  /** 아직 데이터가 없으면 undefined (요청 중이거나 첫 요청이 실패한 상태). */
  parcels: Parcel[] | undefined;
  summary: ParcelSummary | undefined;
  isPending: boolean;
  isRefetching: boolean;
  error: ApiError | null;
  refetch: () => void;
}

/** 홈 '내 택배' — `GET /parcel/me` 전체 목록을 카드 모델과 요약으로 바꿔 돌려준다. */
export function useMyParcels(): UseMyParcelsResult {
  const now = useNow(NOW_INTERVAL_MS);
  // 켜 둔 채로 기기 시계를 바꿔도 앱에 돌아오면 서버 경과 시간으로 다시 맞춘다.
  const query = useQuery({ ...parcelQueries.mine(), refetchOnWindowFocus: 'always' });
  const { data, dataUpdatedAt } = query;
  // 경과 시간은 응답을 받은 시각부터 세야 해서 select 대신 여기서 바꾼다 (select 는 받은 시각을 모른다).
  const parcels = useMemo(
    () => data && toParcelCards(data, now, dataUpdatedAt),
    [data, dataUpdatedAt, now],
  );

  return {
    parcels,
    summary: parcels && summarizeParcels(parcels),
    isPending: query.isPending,
    isRefetching: query.isRefetching,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: () => void query.refetch(),
  };
}
