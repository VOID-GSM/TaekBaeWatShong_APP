import {
  useDeleteAllNotificationsMutation,
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
} from '@taekbae/api';
import type { ParcelNotification } from '@taekbae/types';
import { useCallback, useState } from 'react';

import { confirmAsync } from '@/shared/lib';

export interface UseManageNotificationsResult {
  /** 안 읽은 알림을 모두 읽음 처리한다. 확인창은 띄우지 않는다 — 되돌릴 일이 없는 동작이라. */
  markAllRead: () => Promise<void>;
  /** 확인창을 띄운 뒤 받은 알림을 모두 지운다. */
  deleteAll: () => Promise<void>;
  /** 확인창을 띄운 뒤 알림 하나를 지운다. */
  deleteOne: (notification: ParcelNotification) => Promise<void>;
  /** 세 동작 중 하나가 진행 중. 진행 중에는 다른 동작을 받지 않는다. */
  isPending: boolean;
  /** 마지막 실패 문구. 다시 시도하면 지운다. */
  error: string | null;
}

/** 알림 화면의 모두 읽음·전체 삭제·한 건 삭제. 결과는 mutation 이 알림 목록 캐시를 직접 고쳐 반영한다. */
export function useManageNotifications(): UseManageNotificationsResult {
  const readAll = useMarkAllNotificationsReadMutation();
  const removeAll = useDeleteAllNotificationsMutation();
  const removeOne = useDeleteNotificationMutation();
  const [error, setError] = useState<string | null>(null);
  const isPending = readAll.isPending || removeAll.isPending || removeOne.isPending;
  const { mutateAsync: readAllAsync } = readAll;
  const { mutateAsync: removeAllAsync } = removeAll;
  const { mutateAsync: removeOneAsync } = removeOne;

  const run = useCallback(async (action: () => Promise<unknown>, failure: string) => {
    setError(null);
    try {
      await action();
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : '';
      setError(`${failure} ${reason}`.trim());
    }
  }, []);

  const markAllRead = useCallback(async () => {
    if (isPending) return;
    await run(() => readAllAsync(), '모두 읽음 처리하지 못했어요.');
  }, [isPending, run, readAllAsync]);

  const deleteAll = useCallback(async () => {
    if (isPending) return;
    const confirmed = await confirmAsync({
      title: '알림을 모두 삭제할까요?',
      message: '삭제한 알림은 되돌릴 수 없어요.',
      confirmLabel: '모두 삭제',
      destructive: true,
    });
    if (!confirmed) return;
    await run(() => removeAllAsync(), '알림을 삭제하지 못했어요.');
  }, [isPending, run, removeAllAsync]);

  const deleteOne = useCallback(
    async (notification: ParcelNotification) => {
      if (isPending) return;
      const confirmed = await confirmAsync({
        title: '이 알림을 삭제할까요?',
        message: notification.title,
        confirmLabel: '삭제',
        destructive: true,
      });
      if (!confirmed) return;
      await run(() => removeOneAsync(notification.id), '알림을 삭제하지 못했어요.');
    },
    [isPending, run, removeOneAsync],
  );

  return { markAllRead, deleteAll, deleteOne, isPending, error };
}
