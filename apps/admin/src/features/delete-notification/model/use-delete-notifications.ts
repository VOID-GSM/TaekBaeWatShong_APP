import { type ApiError, useDeleteNotificationsMutation } from '@taekbae/api';
import type { ParcelNotification } from '@taekbae/types';

import { confirmAsync } from '@/shared/lib';

export interface UseDeleteNotificationsResult {
  /** 알림 한 건을 확인받고 지운다. */
  deleteOne: (notification: ParcelNotification) => Promise<void>;
  /** 받은 알림을 모두 확인받고 지운다. */
  deleteAll: () => Promise<void>;
  isPending: boolean;
  error: ApiError | null;
}

/** 알림 삭제. 지운 알림은 되돌릴 수 없어 항상 확인을 받는다. 처리 중이면 다시 요청하지 않는다. */
export function useDeleteNotifications(): UseDeleteNotificationsResult {
  const { mutate, isPending, error } = useDeleteNotificationsMutation();

  return {
    deleteOne: async (notification) => {
      if (isPending) return;
      const confirmed = await confirmAsync({
        title: '이 알림을 지울까요?',
        message: notification.title,
        confirmLabel: '삭제',
        destructive: true,
      });
      if (confirmed) mutate({ notificationIds: [notification.id] });
    },
    deleteAll: async () => {
      if (isPending) return;
      const confirmed = await confirmAsync({
        title: '알림을 모두 지울까요?',
        message: '지운 알림은 다시 볼 수 없어요.',
        confirmLabel: '모두 삭제',
        destructive: true,
      });
      // 본문 없이 보내면 서버가 받은 알림을 모두 지운다.
      if (confirmed) mutate({});
    },
    isPending,
    error,
  };
}
