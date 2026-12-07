import { useBlockChatUserMutation, useUnblockChatUserMutation } from '@taekbae/api';
import { useCallback, useState } from 'react';

import { confirmAsync } from '@/shared/lib';

export interface UseBlockChatUserParams {
  /** 차단할 상대 user id. 방을 불러오기 전이면 undefined. */
  partnerId: number | undefined;
  roomId: number;
  /** 지금 차단한 상태인지(서버 `partner.blocked`). */
  blocked: boolean;
}

export interface UseBlockChatUserResult {
  /** 확인창을 띄운 뒤 차단하거나 해제한다. */
  toggle: () => Promise<void>;
  isPending: boolean;
  /** 마지막 실패 문구. 다시 시도하면 지운다. */
  error: string | null;
}

/** 채팅 상대 차단·차단 해제. 결과는 방을 다시 받아 `partner.blocked` 로 반영한다. */
export function useBlockChatUser({
  partnerId,
  roomId,
  blocked,
}: UseBlockChatUserParams): UseBlockChatUserResult {
  const block = useBlockChatUserMutation();
  const unblock = useUnblockChatUserMutation();
  const [error, setError] = useState<string | null>(null);
  const isPending = block.isPending || unblock.isPending;
  const { mutateAsync: blockAsync } = block;
  const { mutateAsync: unblockAsync } = unblock;

  const toggle = useCallback(async () => {
    if (partnerId === undefined || isPending) return;
    const confirmed = await confirmAsync(
      blocked
        ? {
            title: '차단을 해제할까요?',
            message: '다시 메시지를 주고받을 수 있어요.',
            confirmLabel: '차단 해제',
          }
        : {
            title: '이 사용자를 차단할까요?',
            message:
              '차단하면 서로 메시지를 주고받을 수 없고, 상대가 보낸 메시지가 보이지 않아요. 언제든 해제할 수 있어요.',
            confirmLabel: '차단',
            destructive: true,
          },
    );
    if (!confirmed) return;

    setError(null);
    try {
      await (blocked ? unblockAsync : blockAsync)({ userId: partnerId, roomId });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : '';
      setError(`${blocked ? '차단을 해제하지' : '차단하지'} 못했어요. ${reason}`.trim());
    }
  }, [partnerId, roomId, blocked, isPending, blockAsync, unblockAsync]);

  return { toggle, isPending, error };
}
