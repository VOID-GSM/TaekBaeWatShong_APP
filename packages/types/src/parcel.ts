import { z } from 'zod';

/**
 * 서버 시각으로 계산한 도착 후 경과 (SERVER#54). 배포 전 서버는 두 필드를 보내지 않아 생략을 허용한다.
 * - `elapsedSeconds`: 응답 시점까지 흐른 초. ARRIVED 가 아니면 null.
 * - `isOverdue`: ARRIVED 이고 24시간 이상 지났으면 true (응답 시점 기준).
 */
const serverElapsedShape = {
  elapsedSeconds: z.number().nullish(),
  isOverdue: z.boolean().nullish(),
};

export const parcelStatusSchema = z.enum(['PENDING', 'ARRIVED', 'CLAIMED']);

/**
 * 서버 `ParcelResponse`. 날짜는 타임존 없는 `LocalDateTime` 문자열이다.
 * 목록 응답이라 택배 하나만 어긋나도 전체 조회가 실패하므로, 화면이 쓰는 필드(id, 택배사, 운송장 번호, 별칭)만
 * 엄격하게 보고 나머지는 새 값·null 이 와도 통과시킨다.
 */
export const parcelSchema = z.object({
  id: z.number(),
  deliveryCompany: z.string(),
  invoiceNumber: z.string(),
  alias: z.string(),
  ownerName: z.string().nullish(),
  zone: z.string().nullish(),
  status: z.string(),
  arrivedAt: z.string().nullish(),
  claimedAt: z.string().nullish(),
  unclaimedDays: z.number().nullish(),
  ...serverElapsedShape,
  createdAt: z.string().nullish(),
});

/** `GET /parcel/me` 응답. */
export const parcelListResponseSchema = z.object({
  parcels: z.array(parcelSchema),
});

export type ParcelStatus = z.infer<typeof parcelStatusSchema>;
export type Parcel = z.infer<typeof parcelSchema>;
export type ParcelListResponse = z.infer<typeof parcelListResponseSchema>;

export type MyParcelListParams = { status?: ParcelStatus };

/**
 * `POST /parcel` 요청. 응답은 서버 `ParcelResponse` 라 `parcelSchema` 로 검증한다.
 * `alias` 를 비우면 서버가 사용자 이름을 별칭으로 저장한다. 값 검증은 폼 스키마가 맡는다.
 */
export interface ParcelRegisterRequest {
  deliveryCompany: string;
  invoiceNumber: string;
  alias?: string;
}

/**
 * `GET /parcel/zone/summary` 응답 — 구역별 보관(ARRIVED) 택배 수. 사용자 앱 약도용이라 택배 정보 없이 수만 받는다.
 * 서버 SERVER#44. A~F 를 항상 순서대로 주고, 구역 미배정 택배는 세지 않는다.
 */
export const zoneSummaryResponseSchema = z.object({
  zones: z.array(z.object({ zone: z.string(), count: z.number() })),
});

/**
 * `GET /parcel/unclaimed/ranking` 응답 — 도착 후 24시간이 지나도 찾아가지 않은 택배를 오래된 순으로 최대 3건.
 * 택배 별칭은 모든 사용자에게 보이면 안 돼 응답에 없다(SERVER#45). 구역 미배정이면 `zone` 이 null.
 * 방치 시간은 `elapsedSeconds` 로 계산하고, `arrivedAt` 은 시각 표시에만 쓴다.
 */
export const unclaimedRankingResponseSchema = z.object({
  ranks: z.array(
    z.object({
      rank: z.number(),
      ownerName: z.string(),
      zone: z.string().nullish(),
      arrivedAt: z.string(),
      elapsedSeconds: z.number().nullish(),
    }),
  ),
});

export type ZoneSummaryResponse = z.infer<typeof zoneSummaryResponseSchema>;
export type UnclaimedRank = z.infer<typeof unclaimedRankingResponseSchema>['ranks'][number];

/** `PATCH /parcel/claim` 요청. 본인 택배이면서 ARRIVED 인 것만 처리된다. */
export interface ParcelClaimRequest {
  invoiceNumber: string;
}

/** `PATCH /parcel/claim` 응답. `message` 는 서버가 정한 화면 안내 문구다 (예: "회수가 완료되었습니다!"). */
export const parcelClaimResponseSchema = z.object({
  id: z.number(),
  invoiceNumber: z.string(),
  alias: z.string(),
  zone: z.string().nullish(),
  status: z.string(),
  claimedAt: z.string().nullish(),
  message: z.string(),
});

export type ParcelClaimResponse = z.infer<typeof parcelClaimResponseSchema>;

/**
 * `POST /parcel/claim-qr` 응답 — 택배함 키오스크에 보여 줄 내 수령 QR.
 * 발급 후 `expiresInSeconds`(5분) 뒤 만료되고, 사용자당 하나라 다시 발급하면 이전 QR 은 바로 무효가 된다.
 * 키오스크가 찍으면 한 번에 폐기된다. `qrImageUrl` 은 300×300 PNG data URL 이다.
 */
export const parcelClaimQrSchema = z.object({
  qrToken: z.string(),
  qrImageUrl: z.string().startsWith('data:image/'),
  expiresInSeconds: z.number().int().positive(),
});

export type ParcelClaimQr = z.infer<typeof parcelClaimQrSchema>;

/** 보관 구역. A~C 는 1번 선반 상·중·하단, D~F 는 2번 선반 상·중·하단 (서버 `Zone`). */
export const zoneSchema = z.enum(['A', 'B', 'C', 'D', 'E', 'F']);
export type Zone = z.infer<typeof zoneSchema>;

/** `GET /parcel` (관리자) 쿼리. 생략하면 PENDING·ARRIVED 전체 + 3일 이내 CLAIMED. */
export type AdminParcelListParams = { status?: ParcelStatus };

/**
 * `GET /parcel/zone` (관리자) 응답 — 보관 중(ARRIVED) 택배를 구역별로 묶은 것.
 * 구역을 생략하고 부르면 A~F 다음에 미배정(`zone: null`) 그룹이 오고, 택배가 없는 구역도 `count: 0` 으로 온다.
 * 서버에 구역이 새로 생겨도 목록 전체가 깨지지 않도록 `zone` 은 enum 이 아닌 문자열로 받는다.
 */
export const parcelZoneGroupResponseSchema = z.object({
  zones: z.array(
    z.object({
      zone: z.string().nullable(),
      count: z.number(),
      parcels: z.array(
        z.object({
          id: z.number(),
          invoiceNumber: z.string(),
          alias: z.string(),
          ownerName: z.string(),
          arrivedAt: z.string().nullish(),
          unclaimedDays: z.number().nullish(),
          ...serverElapsedShape,
        }),
      ),
    }),
  ),
});

export type ParcelZoneGroup = z.infer<typeof parcelZoneGroupResponseSchema>['zones'][number];
export type ParcelZoneGroupParcel = ParcelZoneGroup['parcels'][number];

/** `PATCH /parcel/{parcelId}/zone` 요청. `parcelId` 는 경로, `zone` 만 바디로 간다. */
export interface ParcelZoneAssignRequest {
  parcelId: number;
  zone: Zone;
}

/** `PATCH /parcel/{parcelId}/zone` 응답. */
export const parcelZoneAssignResponseSchema = z.object({
  id: z.number(),
  invoiceNumber: z.string(),
  zone: z.string().nullish(),
  status: z.string(),
  arrivedAt: z.string().nullish(),
});

export type ParcelZoneAssignResponse = z.infer<typeof parcelZoneAssignResponseSchema>;

/**
 * `PATCH /parcel/complete` 요청 (관리자) — PENDING 택배를 도착(ARRIVED) 처리한다. 응답은 `parcelSchema` 로 검증한다.
 * `zone` 을 생략하면 구역을 바꾸지 않는다.
 */
export interface ParcelCompleteRequest {
  invoiceNumber: string;
  zone?: string;
}
