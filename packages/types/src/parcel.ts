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
  status: z.string(),
  arrivedAt: z.string().nullish(),
  claimedAt: z.string().nullish(),
  /** 주인이 지정한 대리 수령인 이름. 없으면 null. */
  delegateName: z.string().nullish(),
  unclaimedDays: z.number().nullish(),
  ...serverElapsedShape,
  createdAt: z.string().nullish(),
});

/** `GET /parcel/me`, `GET /parcel/delegated` 응답. */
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
 * `GET /parcel/unclaimed/ranking` 응답 — 도착 후 24시간이 지나도 찾아가지 않은 택배를 오래된 순으로 최대 3건.
 * 택배 별칭은 모든 사용자에게 보이면 안 돼 응답에 없다(SERVER#45).
 * 방치 시간은 `elapsedSeconds` 로 계산하고, `arrivedAt` 은 시각 표시에만 쓴다.
 */
export const unclaimedRankingResponseSchema = z.object({
  ranks: z.array(
    z.object({
      rank: z.number(),
      ownerName: z.string(),
      arrivedAt: z.string(),
      elapsedSeconds: z.number().nullish(),
    }),
  ),
});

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

/**
 * `GET /parcel/delegate/candidates` 응답 — 대리 수령인으로 지정할 수 있는 사람(이름순, 최대 20명).
 * 학번은 오지 않고 학년·반만 온다. 선생님이거나 학번이 없으면 null.
 */
export const parcelDelegateCandidateListSchema = z.object({
  candidates: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      /** 알려진 값은 `STUDENT`·`TEACHER`. */
      role: z.string(),
      grade: z.number().nullish(),
      classNumber: z.number().nullish(),
    }),
  ),
});

export type ParcelDelegateCandidate = z.infer<
  typeof parcelDelegateCandidateListSchema
>['candidates'][number];

/** `PATCH /parcel/{parcelId}/delegate` 요청. */
export interface ParcelDelegateRequest {
  /** 대리 수령인의 사용자 id */
  userId: number;
}

/** `GET /parcel` (관리자) 쿼리. 생략하면 PENDING·ARRIVED 전체 + 3일 이내 CLAIMED. */
export type AdminParcelListParams = { status?: ParcelStatus };

/**
 * `PATCH /parcel/complete` 요청 (관리자) — PENDING 택배를 도착(ARRIVED) 처리한다. 응답은 `parcelSchema` 로 검증한다.
 */
export interface ParcelCompleteRequest {
  invoiceNumber: string;
}
