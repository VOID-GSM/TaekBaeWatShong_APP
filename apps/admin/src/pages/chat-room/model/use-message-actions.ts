import { useCallback, useMemo, useState } from 'react';

import type { ChatBubbleMessage } from '@/entities/chat';
import type { ChatInputEditing } from '@/features/send-chat-message';
import type { ActionSheetOption } from '@/shared/ui';

export interface UseMessageActionsParams {
  send: (content: string) => Promise<void>;
  edit: (messageId: number, content: string) => Promise<void>;
}

export interface UseMessageActionsResult {
  /** 길게 눌러 메뉴를 연 메시지. 없으면 메뉴를 닫는다. */
  menuTarget: ChatBubbleMessage | null;
  menuOptions: ActionSheetOption[];
  openMenu: (message: ChatBubbleMessage) => void;
  closeMenu: () => void;
  /** 고치고 있는 메시지. 있으면 입력창이 수정 모드가 된다. */
  editing: ChatInputEditing | null;
  cancelEdit: () => void;
  /** 입력창 전송. 수정 중이면 그 메시지를 고치고, 아니면 새 메시지를 보낸다. 실패하면 에러를 던진다. */
  submit: (content: string) => Promise<void>;
}

/** 내 말풍선을 길게 눌러 여는 메뉴(수정)와 입력창 수정 모드를 관리한다. */
export function useMessageActions({
  send,
  edit,
}: UseMessageActionsParams): UseMessageActionsResult {
  const [menuTarget, setMenuTarget] = useState<ChatBubbleMessage | null>(null);
  const [editing, setEditing] = useState<ChatInputEditing | null>(null);

  const menuOptions = useMemo<ActionSheetOption[]>(() => {
    if (!menuTarget) return [];
    return [
      {
        label: '수정',
        onPress: () => setEditing({ id: menuTarget.id, content: menuTarget.content }),
      },
    ];
  }, [menuTarget]);

  const openMenu = useCallback((message: ChatBubbleMessage) => {
    if (message.isMine) setMenuTarget(message);
  }, []);
  const closeMenu = useCallback(() => setMenuTarget(null), []);
  const cancelEdit = useCallback(() => setEditing(null), []);

  const submit = useCallback(
    async (content: string) => {
      if (!editing) {
        await send(content);
        return;
      }
      // 내용이 그대로면 요청 없이 수정만 끝낸다.
      if (content !== editing.content.trim()) await edit(editing.id, content);
      setEditing(null);
    },
    [editing, send, edit],
  );

  return { menuTarget, menuOptions, openMenu, closeMenu, editing, cancelEdit, submit };
}
