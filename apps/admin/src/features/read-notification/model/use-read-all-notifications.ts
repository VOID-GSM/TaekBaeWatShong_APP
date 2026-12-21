import { type ApiError, useMarkAllNotificationsReadMutation } from '@taekbae/api';

export interface UseReadAllNotificationsResult {
  /** 안 읽은 알림을 모두 읽음 처리한다. 처리 중이면 다시 요청하지 않는다. */
  readAll: () => void;
  isPending: boolean;
  error: ApiError | null;
}

/** 알림 화면의 '모두 읽음'. 되돌릴 일이 없어 확인 없이 바로 보낸다. */
export function useReadAllNotifications(): UseReadAllNotificationsResult {
  const { mutate, isPending, error } = useMarkAllNotificationsReadMutation();
  return {
    readAll: () => {
      if (!isPending) mutate();
    },
    isPending,
    error,
  };
}
