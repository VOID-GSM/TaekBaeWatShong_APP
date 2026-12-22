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
  parcelListResponseSchema,
  type ParcelRegisterRequest,
  parcelSchema,
  type ParcelZoneAssignRequest,
  type ParcelZoneAssignResponse,
  parcelZoneAssignResponseSchema,
  type ParcelZoneGroup,
  parcelZoneGroupResponseSchema,
  type UnclaimedRank,
  unclaimedRankingResponseSchema,
  type ZoneSummaryResponse,
  zoneSummaryResponseSchema,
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

/** `GET /parcel/zone/summary` — 구역별 보관 중인 택배 수. */
export async function fetchZoneSummary(): Promise<ZoneSummaryResponse['zones']> {
  const { data } = await api().get('/parcel/zone/summary');
  return parseResponse(zoneSummaryResponseSchema, data).zones;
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

/** `GET /parcel` — 모든 사용자의 택배 (관리자). `status` 를 생략하면 PENDING·ARRIVED 전체 + 3일 이내 CLAIMED. */
export async function fetchAllParcels(params: AdminParcelListParams = {}): Promise<Parcel[]> {
  const { data } = await api().get('/parcel', { params });
  return parseResponse(parcelListResponseSchema, data).parcels;
}

/** `GET /parcel/zone` — 보관 중인 택배를 구역별로 (관리자). A~F 다음에 미배정(`zone: null`) 그룹이 온다. */
export async function fetchParcelsByZone(): Promise<ParcelZoneGroup[]> {
  const { data } = await api().get('/parcel/zone');
  return parseResponse(parcelZoneGroupResponseSchema, data).zones;
}

/** `PATCH /parcel/{parcelId}/zone` — 택배의 보관 구역을 배정하거나 옮긴다 (관리자). */
export async function assignParcelZone({
  parcelId,
  zone,
}: ParcelZoneAssignRequest): Promise<ParcelZoneAssignResponse> {
  const { data } = await api().patch(`/parcel/${parcelId}/zone`, { zone });
  return parseResponse(parcelZoneAssignResponseSchema, data);
}

/**
 * `PATCH /parcel/complete` — 관리자가 스캔한 운송장의 택배를 도착(ARRIVED) 처리한다.
 * 404(등록되지 않은 운송장)·409(PENDING 이 아님)는 서버가 한국어 message 를 보낸다.
 */
export async function completeParcel(request: ParcelCompleteRequest): Promise<Parcel> {
  const { data } = await api().patch('/parcel/complete', request);
  return parseResponse(parcelSchema, data);
}
