import { z } from 'zod';

/** 서버가 보내는 알림 종류. 목록 스키마는 이 값으로 막지 않고 문자열로 받는다(아래 설명). */
export const notificationTypeSchema = z.enum([
  'REGISTERED',
  'ARRIVED',
  'ZONE_ASSIGNED',
  'CLAIMED',
  'UNCLAIMED_REMINDER',
]);

/**
 * 서버 `NotificationResponse` — 택배 상태가 바뀔 때마다 쌓이는 알림 한 건.
 * 목록 응답이라 한 건만 어긋나도 전체가 실패하므로, `parcelSchema`·`adminReportSchema` 처럼 `type`·`createdAt` 은
 * 문자열로만 받는다(모르는 종류는 화면에서 기본 아이콘으로, 해석할 수 없는 시각은 원문 그대로 보여 준다).
 * `unclaimedDays` 는 방치 알림(UNCLAIMED_REMINDER)에만 온다.
 */
export const parcelNotificationSchema = z.object({
  id: z.number(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  parcelId: z.number(),
  unclaimedDays: z.number().nullish(),
  isRead: z.boolean(),
  createdAt: z.string(),
});

/**
 * `GET /notification` 응답. `unreadCount` 는 이 페이지가 아니라 안 읽은 알림 전체 개수다.
 * `nextCursor` 가 없으면(null) 마지막 페이지.
 */
export const notificationListResponseSchema = z.object({
  unreadCount: z.number(),
  notifications: z.array(parcelNotificationSchema),
  nextCursor: z.number().nullish(),
});

/** `PATCH /notification/{id}/read` 응답. 이미 읽은 알림에도 같은 형태로 온다. */
export const notificationReadResponseSchema = z.object({
  id: z.number(),
  isRead: z.boolean(),
  unreadCount: z.number(),
});

/** `PATCH /notification/read-all` 응답. 안 읽은 알림이 없어도 같은 형태(`updatedCount: 0`)로 온다. */
export const notificationReadAllResponseSchema = z.object({
  updatedCount: z.number(),
  unreadCount: z.number(),
});

/** `DELETE /notification` 응답. 남의 알림·이미 지운 id 는 건너뛰어 `deletedCount` 에 들어가지 않는다. */
export const notificationDeleteResponseSchema = z.object({
  deletedCount: z.number(),
  unreadCount: z.number(),
});

/** `GET`·`PATCH /notification/settings` 응답. 계정 단위 설정이고, 한 번도 바꾼 적이 없으면 `pushEnabled` 는 true. */
export const notificationSettingSchema = z.object({
  pushEnabled: z.boolean(),
});

export type NotificationType = z.infer<typeof notificationTypeSchema>;
// `Notification` 이 아닌 이유: DOM 전역 `Notification` 타입·expo-notifications 와 헷갈리지 않게.
export type ParcelNotification = z.infer<typeof parcelNotificationSchema>;
export type NotificationListResponse = z.infer<typeof notificationListResponseSchema>;
export type NotificationReadResponse = z.infer<typeof notificationReadResponseSchema>;
export type NotificationSetting = z.infer<typeof notificationSettingSchema>;
export type NotificationReadAllResponse = z.infer<typeof notificationReadAllResponseSchema>;
export type NotificationDeleteResponse = z.infer<typeof notificationDeleteResponseSchema>;

/**
 * `DELETE /notification` 요청. `notificationIds`(1~100개)를 빼면 받은 알림을 **모두** 지운다.
 * 서버는 행을 지우지 않고 숨긴다(soft delete) — 지운 알림은 목록·`unreadCount` 에서 빠진다.
 */
export interface NotificationDeleteRequest {
  notificationIds?: number[];
}

/** `PATCH /notification/settings` 요청. false 면 이 계정의 모든 기기로 푸시를 보내지 않는다(알림 목록에는 계속 쌓인다). */
export interface NotificationSettingUpdateRequest {
  pushEnabled: boolean;
}

/** `GET /notification` 쿼리. `cursor` 는 이전 응답의 `nextCursor`, `size` 는 서버 기본 20(1~100). */
export interface NotificationListParams {
  cursor?: number;
  size?: number;
}
