import { type ApiError, parcelQueries } from '@taekbae/api';
import type { Parcel } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';

import { type ListedParcel, toListedParcels } from './listed-parcel';

export interface UseListedParcelsResult {
  /** 아직 데이터가 없으면 undefined. */
  parcels: ListedParcel[] | undefined;
  error: ApiError | null;
  refetch: () => Promise<unknown>;
}

const select = (parcels: Parcel[]) => toListedParcels(parcels, new Date());

/** 미도착(PENDING)·가져감(CLAIMED, 3일 이내) 목록 — `GET /parcel?status=`. `enabled` 가 false 면 요청하지 않는다. */
export function useListedParcels(
  status: 'PENDING' | 'CLAIMED',
  enabled = true,
): UseListedParcelsResult {
  const query = useQuery({ ...parcelQueries.adminList({ status }), select, enabled });

  return {
    parcels: query.data,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: query.error as ApiError | null,
    refetch: query.refetch,
  };
}
