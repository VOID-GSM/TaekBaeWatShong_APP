import {
  type NotificationDeleteResponse,
  notificationDeleteResponseSchema,
  type NotificationListParams,
  type NotificationListResponse,
  notificationListResponseSchema,
  type NotificationReadAllResponse,
  notificationReadAllResponseSchema,
  type NotificationReadResponse,
  notificationReadResponseSchema,
  type NotificationSetting,
  notificationSettingSchema,
  type NotificationSettingUpdateRequest,
} from '@taekbae/types';

import { api, parseResponse } from '../client';

/**
 * `GET /notification` — 내 알림 목록 한 페이지(최신순).
 * `cursor`·`size` 는 값이 있을 때만 보낸다 — 첫 페이지에 `cursor=` 를 빈 값으로 보내지 않게.
 */
export async function fetchNotifications(
  params: NotificationListParams = {},
): Promise<NotificationListResponse> {
  const query: NotificationListParams = {};
  if (params.cursor != null) query.cursor = params.cursor;
  if (params.size != null) query.size = params.size;
  const { data } = await api().get('/notification', { params: query });
  return parseResponse(notificationListResponseSchema, data);
}

/** `PATCH /notification/{id}/read` — 알림 하나를 읽음으로 바꾼다. 이미 읽은 알림이어도 성공한다. */
export async function markNotificationRead(
  notificationId: number,
): Promise<NotificationReadResponse> {
  const { data } = await api().patch(`/notification/${notificationId}/read`);
  return parseResponse(notificationReadResponseSchema, data);
}

/** `PATCH /notification/read-all` — 안 읽은 알림을 모두 읽음으로 바꾼다. 안 읽은 알림이 없어도 성공한다. */
export async function markAllNotificationsRead(): Promise<NotificationReadAllResponse> {
  const { data } = await api().patch('/notification/read-all');
  return parseResponse(notificationReadAllResponseSchema, data);
}

/** `DELETE /notification/{id}` — 알림 하나를 지운다(204). 이미 지운 알림이면 404. */
export async function deleteNotification(notificationId: number): Promise<void> {
  await api().delete(`/notification/${notificationId}`);
}

/** `DELETE /notification` — 본문 없이 보내 받은 알림을 모두 지운다. 지운 알림이 없어도 성공한다. */
export async function deleteAllNotifications(): Promise<NotificationDeleteResponse> {
  const { data } = await api().delete('/notification');
  return parseResponse(notificationDeleteResponseSchema, data);
}

/** `GET /notification/settings` — 내 계정의 푸시 알림 수신 설정. 바꾼 적이 없으면 `pushEnabled: true`. */
export async function fetchNotificationSetting(): Promise<NotificationSetting> {
  const { data } = await api().get('/notification/settings');
  return parseResponse(notificationSettingSchema, data);
}

/**
 * `PATCH /notification/settings` — 푸시 알림 수신 여부를 바꾸고 바뀐 설정을 돌려준다.
 * 끌 때 기기 토큰은 지우지 않는다 — 서버가 이 계정으로 푸시를 보내지 않을 뿐이라 다시 켜면 바로 온다.
 */
export async function updateNotificationSetting(
  request: NotificationSettingUpdateRequest,
): Promise<NotificationSetting> {
  const { data } = await api().patch('/notification/settings', request);
  return parseResponse(notificationSettingSchema, data);
}
