import type {
  NotificationDeleteRequest,
  NotificationDeleteResponse,
  NotificationListResponse,
  NotificationReadAllResponse,
  NotificationReadResponse,
  NotificationSetting,
} from '@taekbae/types';
import {
  type InfiniteData,
  infiniteQueryOptions,
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '../client';
import {
  deleteNotifications,
  fetchNotifications,
  fetchNotificationSetting,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationSetting,
} from './notification.api';
import { notificationKeys } from './notification.keys';

export const notificationQueries = {
  /**
   * 내 알림 무한 목록. 탭의 안 읽음 점과 알림 화면이 이 캐시 하나를 같이 쓴다 —
   * 안 읽은 개수는 별도 요청 없이 첫 페이지의 `unreadCount` 를 본다.
   */
  list: () =>
    infiniteQueryOptions({
      queryKey: notificationKeys.list(),
      queryFn: ({ pageParam }) => fetchNotifications({ cursor: pageParam }),
      initialPageParam: undefined as number | undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),
  /** 내 푸시 알림 수신 설정(계정 단위). */
  settings: () =>
    queryOptions({
      queryKey: notificationKeys.settings(),
      queryFn: fetchNotificationSetting,
    }),
};

export function useMarkNotificationReadMutation(): UseMutationResult<
  NotificationReadResponse,
  ApiError,
  number
> {
  const queryClient = useQueryClient();
  return useMutation<NotificationReadResponse, ApiError, number>({
    mutationFn: markNotificationRead,
    // 읽음 요청 전에 시작된 목록 재조회(탭 재진입·앱 복귀)가 늦게 끝나면 아래에서 고친 값을 덮어쓴다 — 먼저 취소한다.
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.list() });
    },
    // 무효화하지 않고 캐시를 직접 고친다 — 무한 목록을 무효화하면 받아 둔 페이지를 전부 다시 받고 스크롤 위치가 흔들린다.
    onSuccess: (res) => {
      queryClient.setQueryData<InfiniteData<NotificationListResponse, number | undefined>>(
        notificationKeys.list(),
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              // 응답의 unreadCount 가 서버 기준 최신값이라 모든 페이지에 같이 넣는다(화면은 첫 페이지 값을 본다).
              unreadCount: res.unreadCount,
              notifications: page.notifications.map((notification) =>
                notification.id === res.id ? { ...notification, isRead: true } : notification,
              ),
            })),
          },
      );
    },
  });
}

type NotificationListData = InfiniteData<NotificationListResponse, number | undefined>;

/**
 * 안 읽은 알림을 모두 읽음 처리한다. 받아 둔 목록은 다시 받지 않고 캐시에서 모두 읽음으로 바꾼다
 * (한 건 읽음과 같은 이유 — 무한 목록을 무효화하면 스크롤 위치가 흔들린다).
 */
export function useMarkAllNotificationsReadMutation(): UseMutationResult<
  NotificationReadAllResponse,
  ApiError,
  void
> {
  const queryClient = useQueryClient();
  return useMutation<NotificationReadAllResponse, ApiError, void>({
    mutationFn: () => markAllNotificationsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.list() });
    },
    onSuccess: (res) => {
      queryClient.setQueryData<NotificationListData>(
        notificationKeys.list(),
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              unreadCount: res.unreadCount,
              notifications: page.notifications.map((notification) =>
                notification.isRead ? notification : { ...notification, isRead: true },
              ),
            })),
          },
      );
    },
  });
}

/**
 * 알림을 지운다. 변수가 `{ notificationIds }` 면 그 알림만, `{}` 면 받은 알림을 **모두** 지운다.
 * 지운 알림을 캐시에서 바로 빼고, 뒤 페이지가 당겨 오도록 목록을 다시 받는다.
 */
export function useDeleteNotificationsMutation(): UseMutationResult<
  NotificationDeleteResponse,
  ApiError,
  NotificationDeleteRequest
> {
  const queryClient = useQueryClient();
  return useMutation<NotificationDeleteResponse, ApiError, NotificationDeleteRequest>({
    mutationFn: deleteNotifications,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.list() });
    },
    onSuccess: (res, { notificationIds }) => {
      const deleted = notificationIds ? new Set(notificationIds) : null;
      queryClient.setQueryData<NotificationListData>(notificationKeys.list(), (data) => {
        if (!data) return data;
        // 전체 삭제면 첫 페이지만 빈 목록으로 남긴다 — 다음 커서로 지운 알림을 이어 받지 않게.
        if (!deleted) {
          return {
            pages: [{ unreadCount: res.unreadCount, notifications: [], nextCursor: null }],
            pageParams: data.pageParams.slice(0, 1),
          };
        }
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            unreadCount: res.unreadCount,
            notifications: page.notifications.filter(
              (notification) => !deleted.has(notification.id),
            ),
          })),
        };
      });
    },
    // 성공·실패와 관계없이 서버 목록으로 맞춘다(실패해도 일부가 지워졌을 수 있다).
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list() }),
  });
}

interface UpdateNotificationSettingContext {
  previous: NotificationSetting | undefined;
}

/**
 * 푸시 알림 수신 설정을 바꾼다. 변수는 바꿀 값(`pushEnabled`).
 * 스위치가 바로 움직이도록 캐시를 먼저 고치고, 실패하면 이전 값으로 되돌린다. 성공하면 응답으로 캐시를 맞춘다.
 */
export function useUpdateNotificationSettingMutation(): UseMutationResult<
  NotificationSetting,
  ApiError,
  boolean,
  UpdateNotificationSettingContext
> {
  const queryClient = useQueryClient();
  const queryKey = notificationKeys.settings();
  return useMutation<NotificationSetting, ApiError, boolean, UpdateNotificationSettingContext>({
    mutationFn: (pushEnabled) => updateNotificationSetting({ pushEnabled }),
    onMutate: async (pushEnabled) => {
      // 진행 중인 조회가 늦게 끝나 낙관적 값을 덮어쓰지 않게 먼저 취소한다.
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<NotificationSetting>(queryKey);
      queryClient.setQueryData<NotificationSetting>(queryKey, { pushEnabled });
      return { previous };
    },
    onError: (_error, _pushEnabled, context) => {
      if (context?.previous) {
        queryClient.setQueryData<NotificationSetting>(queryKey, context.previous);
      } else {
        // 조회 전에 바꾼 경우 — 되돌릴 값이 없으니 서버 값을 다시 받는다.
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    onSuccess: (setting) => {
      queryClient.setQueryData<NotificationSetting>(queryKey, setting);
    },
  });
}
