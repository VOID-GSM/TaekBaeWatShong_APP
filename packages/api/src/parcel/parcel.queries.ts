import type {
  AdminParcelListParams,
  MyParcelListParams,
  Parcel,
  ParcelClaimQr,
  ParcelClaimRequest,
  ParcelClaimResponse,
  ParcelCompleteRequest,
  ParcelRegisterRequest,
} from '@taekbae/types';
import {
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '../client';
import {
  claimParcel,
  completeParcel,
  fetchAllParcels,
  fetchMyParcels,
  fetchUnclaimedRanking,
  issueParcelClaimQr,
  registerParcel,
} from './parcel.api';
import { parcelKeys } from './parcel.keys';

/** 수령 QR 을 만료 몇 초 전에 새로 받을지. 키오스크 앞에서 보여 주는 도중 만료되지 않게 여유를 둔다. */
export const CLAIM_QR_REFRESH_MARGIN_SECONDS = 30;
/** 만료가 아주 짧게 와도 발급 요청이 쉴 새 없이 반복되지 않게 하는 최소 간격(초). */
const CLAIM_QR_MIN_REFRESH_SECONDS = 10;

/** 수령 QR 을 받은 뒤 새로 받을 때까지의 시간(ms). 서버가 준 `expiresInSeconds` 로만 정한다(기기 시계와 무관). */
export function claimQrRefreshDelay({ expiresInSeconds }: Pick<ParcelClaimQr, 'expiresInSeconds'>) {
  const seconds = Math.max(
    expiresInSeconds - CLAIM_QR_REFRESH_MARGIN_SECONDS,
    Math.min(CLAIM_QR_MIN_REFRESH_SECONDS, expiresInSeconds),
  );
  return seconds * 1000;
}

export const parcelQueries = {
  mine: (params: MyParcelListParams = {}) =>
    queryOptions({ queryKey: parcelKeys.mine(params), queryFn: () => fetchMyParcels(params) }),
  unclaimedRanking: () =>
    queryOptions({ queryKey: parcelKeys.unclaimedRanking(), queryFn: fetchUnclaimedRanking }),
  /** 관리자 — 모든 사용자의 택배 */
  adminList: (params: AdminParcelListParams = {}) =>
    queryOptions({
      queryKey: parcelKeys.adminList(params),
      queryFn: () => fetchAllParcels(params),
    }),
  /**
   * 내 수령 QR. 발급(POST)이지만 "지금 쓸 수 있는 QR" 을 조회하듯 다룬다.
   * - 만료 30초 전에 stale 이 되고 같은 간격으로 다시 발급한다. 앱이 백그라운드면 멈추고, 돌아왔을 때 stale 이면 바로 새로 받는다.
   * - 보는 화면이 없어지면 캐시를 바로 버린다 — 다음에 열 때 만료됐을 수 있는 QR 을 보여 주지 않는다.
   * - 실패해도 다시 시도하지 않는다. 화면이 실패를 알리고 사용자가 다시 받게 한다.
   */
  claimQr: () =>
    queryOptions({
      queryKey: parcelKeys.claimQr(),
      queryFn: issueParcelClaimQr,
      staleTime: (query) => (query.state.data ? claimQrRefreshDelay(query.state.data) : 0),
      refetchInterval: (query) =>
        query.state.data ? claimQrRefreshDelay(query.state.data) : false,
      gcTime: 0,
      retry: false,
    }),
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

export function useCompleteParcelMutation(): UseMutationResult<
  Parcel,
  ApiError,
  ParcelCompleteRequest
> {
  const queryClient = useQueryClient();
  return useMutation<Parcel, ApiError, ParcelCompleteRequest>({
    mutationFn: completeParcel,
    // 도착 처리한 택배가 목록에 반영되게 한다. 연속 스캔을 막지 않도록 기다리지 않는다.
    // 타임아웃·응답 유실로 실패해도 서버에서는 처리됐을 수 있어 성공 여부와 관계없이 서버 상태로 맞춘다.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
    },
  });
}
