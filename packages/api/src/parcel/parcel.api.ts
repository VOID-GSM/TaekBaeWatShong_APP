import {
  type AdminParcelListParams,
  type MyParcelListParams,
  type Parcel,
  type ParcelClaimQr,
  parcelClaimQrSchema,
  type ParcelClaimRequest,
  type ParcelClaimResponse,
  parcelClaimResponseSchema,
  type ParcelCompleteRequest,
  type ParcelDelegateCandidate,
  parcelDelegateCandidateListSchema,
  type ParcelDelegateRequest,
  parcelListResponseSchema,
  type ParcelRegisterRequest,
  parcelSchema,
  type UnclaimedRank,
  unclaimedRankingResponseSchema,
} from '@taekbae/types';

import { api, parseResponse } from '../client';

/** `GET /parcel/me` — 로그인한 사용자의 택배 목록. */
export async function fetchMyParcels(params: MyParcelListParams = {}): Promise<Parcel[]> {
  const { data } = await api().get('/parcel/me', { params });
  return parseResponse(parcelListResponseSchema, data).parcels;
}

/** `POST /parcel` — 받을 택배를 운송장 번호로 등록한다. 등록된 택배는 PENDING 으로 시작한다. */
export async function registerParcel(request: ParcelRegisterRequest): Promise<Parcel> {
  const { data } = await api().post('/parcel', request);
  return parseResponse(parcelSchema, data);
}

/** `GET /parcel/unclaimed/ranking` — 도착 후 24시간 넘게 찾아가지 않은 택배 TOP3. */
export async function fetchUnclaimedRanking(): Promise<UnclaimedRank[]> {
  const { data } = await api().get('/parcel/unclaimed/ranking');
  return parseResponse(unclaimedRankingResponseSchema, data).ranks;
}

/**
 * `PATCH /parcel/claim` — 보관함에서 가져간 택배를 수령(CLAIMED) 처리한다.
 * 403(남의 택배)·404(없는 운송장)·409(도착 전·이미 수령)는 서버가 한국어 message 를 보낸다.
 */
export async function claimParcel(request: ParcelClaimRequest): Promise<ParcelClaimResponse> {
  const { data } = await api().patch('/parcel/claim', request);
  return parseResponse(parcelClaimResponseSchema, data);
}

/**
 * `POST /parcel/claim-qr` — 택배함 키오스크에 보여 줄 내 수령 QR 을 발급한다(학생·선생님·관리자, 키오스크 계정은 403).
 * 부를 때마다 새 QR 이 나오고 이전 QR 은 바로 무효가 된다. 5분 뒤 만료되고 키오스크가 한 번 찍으면 폐기된다.
 */
export async function issueParcelClaimQr(): Promise<ParcelClaimQr> {
  const { data } = await api().post('/parcel/claim-qr');
  return parseResponse(parcelClaimQrSchema, data);
}

/** `GET /parcel/delegated` — 다른 사람이 나를 대리 수령인으로 지정한 택배(수령 전만, 등록 최신순). */
export async function fetchDelegatedParcels(): Promise<Parcel[]> {
  const { data } = await api().get('/parcel/delegated');
  return parseResponse(parcelListResponseSchema, data).parcels;
}

/** `GET /parcel/delegate/candidates` — 이름 일부나 학번 전체로 대리 수령인을 찾는다. 두 글자 미만이면 400. */
export async function fetchParcelDelegateCandidates(
  keyword: string,
): Promise<ParcelDelegateCandidate[]> {
  const { data } = await api().get('/parcel/delegate/candidates', { params: { keyword } });
  return parseResponse(parcelDelegateCandidateListSchema, data).candidates;
}

/** `PATCH /parcel/{parcelId}/delegate` — 내 택배의 대리 수령인을 지정한다. 이미 있으면 바뀐다. */
export async function assignParcelDelegate(
  parcelId: number,
  request: ParcelDelegateRequest,
): Promise<Parcel> {
  const { data } = await api().patch(`/parcel/${parcelId}/delegate`, request);
  return parseResponse(parcelSchema, data);
}

/** `DELETE /parcel/{parcelId}/delegate` — 내 택배의 대리 수령인을 해제한다. */
export async function revokeParcelDelegate(parcelId: number): Promise<void> {
  await api().delete(`/parcel/${parcelId}/delegate`);
}

/** `DELETE /parcel/{parcelId}/delegate/me` — 부탁받은 대리 수령을 거절한다. */
export async function declineParcelDelegate(parcelId: number): Promise<void> {
  await api().delete(`/parcel/${parcelId}/delegate/me`);
}

/** `GET /parcel` — 모든 사용자의 택배 (관리자). `status` 를 생략하면 PENDING·ARRIVED 전체 + 3일 이내 CLAIMED. */
export async function fetchAllParcels(params: AdminParcelListParams = {}): Promise<Parcel[]> {
  const { data } = await api().get('/parcel', { params });
  return parseResponse(parcelListResponseSchema, data).parcels;
}

/**
 * `PATCH /parcel/complete` — 관리자가 스캔한 운송장의 택배를 도착(ARRIVED) 처리한다.
 * 404(등록되지 않은 운송장)·409(PENDING 이 아님)는 서버가 한국어 message 를 보낸다.
 */
export async function completeParcel(request: ParcelCompleteRequest): Promise<Parcel> {
  const { data } = await api().patch('/parcel/complete', request);
  return parseResponse(parcelSchema, data);
}
