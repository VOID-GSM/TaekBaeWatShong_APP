import type {
  AdminParcelListParams,
  MyParcelListParams,
  Parcel,
  ParcelClaimRequest,
  ParcelClaimResponse,
  ParcelCompleteRequest,
  ParcelRegisterRequest,
  ParcelZoneAssignRequest,
  ParcelZoneAssignResponse,
} from '@taekbae/types';
import {
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '../client';
import {
  assignParcelZone,
  claimParcel,
  completeParcel,
  fetchAllParcels,
  fetchMyParcels,
  fetchParcelsByZone,
  fetchUnclaimedRanking,
  fetchZoneSummary,
  registerParcel,
} from './parcel.api';
import { parcelKeys } from './parcel.keys';

export const parcelQueries = {
  mine: (params: MyParcelListParams = {}) =>
    queryOptions({ queryKey: parcelKeys.mine(params), queryFn: () => fetchMyParcels(params) }),
  zoneSummary: () =>
    queryOptions({ queryKey: parcelKeys.zoneSummary(), queryFn: fetchZoneSummary }),
  unclaimedRanking: () =>
    queryOptions({ queryKey: parcelKeys.unclaimedRanking(), queryFn: fetchUnclaimedRanking }),
  /** 관리자 — 모든 사용자의 택배 */
  adminList: (params: AdminParcelListParams = {}) =>
    queryOptions({
      queryKey: parcelKeys.adminList(params),
      queryFn: () => fetchAllParcels(params),
    }),
  /** 관리자 — 보관 중인 택배의 구역별 묶음 */
  adminZones: () =>
    queryOptions({ queryKey: parcelKeys.adminZones(), queryFn: fetchParcelsByZone }),
};

export function useRegisterParcelMutation(): UseMutationResult<
  Parcel,
  ApiError,
  ParcelRegisterRequest
> {
  const queryClient = useQueryClient();
  return useMutation<Parcel, ApiError, ParcelRegisterRequest>({
    mutationFn: registerParcel,
    // 재조회를 기다리지 않는다 — 기다리면 등록 버튼이 목록 재조회가 끝날 때까지 로딩으로 남는다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
    },
  });
}

export function useClaimParcelMutation(): UseMutationResult<
  ParcelClaimResponse,
  ApiError,
  ParcelClaimRequest
> {
  const queryClient = useQueryClient();
  return useMutation<ParcelClaimResponse, ApiError, ParcelClaimRequest>({
    mutationFn: claimParcel,
    // 회수한 택배가 '방금 회수한 택배'·홈 목록에 바로 반영되게 한다. 다음 스캔을 막지 않도록 기다리지 않는다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
    },
  });
}

export function useAssignParcelZoneMutation(): UseMutationResult<
  ParcelZoneAssignResponse,
  ApiError,
  ParcelZoneAssignRequest
> {
  const queryClient = useQueryClient();
  return useMutation<ParcelZoneAssignResponse, ApiError, ParcelZoneAssignRequest>({
    mutationFn: assignParcelZone,
    // 구역별 현황·미배정 목록이 함께 바뀐다. 다음 택배 배정을 막지 않도록 재조회를 기다리지 않는다.
    // 응답 유실·타임아웃이면 서버에는 배정됐을 수 있어, 실패해도 다시 불러와 서버 상태에 맞춘다.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
    },
  });
}

export function useCompleteParcelMutation(): UseMutationResult<
  Parcel,
  ApiError,
  ParcelCompleteRequest
> {
  const queryClient = useQueryClient();
  return useMutation<Parcel, ApiError, ParcelCompleteRequest>({
    mutationFn: completeParcel,
    // 도착 처리한 택배가 목록·구역 요약에 반영되게 한다. 연속 스캔을 막지 않도록 기다리지 않는다.
    // 타임아웃·응답 유실로 실패해도 서버에서는 처리됐을 수 있어 성공 여부와 관계없이 서버 상태로 맞춘다.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
    },
  });
}
