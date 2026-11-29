import { type ApiError, parcelQueries } from '@taekbae/api';
import type { Parcel } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';

export interface UsePendingParcelCountResult {
  /** 아직 데이터가 없으면 undefined. */
  count: number | undefined;
  isPending: boolean;
  error: ApiError | null;
  refetch: () => Promise<unknown>;
}

const countParcels = (parcels: Parcel[]) => parcels.length;

/** 도착 예정(PENDING) 택배 수 — `GET /parcel?status=PENDING`. */
export function usePendingParcelCount(): UsePendingParcelCountResult {
  const query = useQuery({
    ...parcelQueries.adminList({ status: 'PENDING' }),
    select: countParcels,
  });

  return {
    count: query.data,
    isPending: query.isPending,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: query.refetch,
  };
}
