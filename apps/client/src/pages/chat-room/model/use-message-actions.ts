import { useCallback, useState } from 'react';

import { canDeleteChatMessage, canEditChatMessage, type ChatBubbleMessage } from '@/entities/chat';
import type { ChatInputEditing } from '@/features/send-chat-message';
import { confirmAsync } from '@/shared/lib';
import type { ActionSheetOption } from '@/shared/ui';

export interface UseMessageActionsParams {
  send: (content: string) => Promise<void>;
  edit: (messageId: number, content: string) => Promise<void>;
  remove: (messageId: number) => Promise<void>;
  /** 삭제에 실패했을 때 화면에 보일 문구. 삭제에 성공하면 null 로 지운다. */
  onError: (message: string | null) => void;
}

export interface UseMessageActionsResult {
  /** 메뉴가 열려 있는지 */
  isMenuOpen: boolean;
  menuOptions: ActionSheetOption[];
  openMenu: (message: ChatBubbleMessage) => void;
  closeMenu: () => void;
  /** 고치고 있는 메시지. 있으면 입력창이 수정 모드가 된다. */
  editing: ChatInputEditing | null;
  cancelEdit: () => void;
  /** 입력창 전송. 수정 중이면 그 메시지를 고치고, 아니면 새 메시지를 보낸다. 실패하면 에러를 던진다. */
  submit: (content: string) => Promise<void>;
}

/** 내 말풍선을 길게 눌러 여는 메뉴(수정·삭제)와 입력창 수정 모드를 관리한다. */
export function useMessageActions({
  send,
  edit,
  remove,
  onError,
}: UseMessageActionsParams): UseMessageActionsResult {
  const [menuOptions, setMenuOptions] = useState<ActionSheetOption[]>([]);
  const [editing, setEditing] = useState<ChatInputEditing | null>(null);

  const removeMessage = useCallback(
    async (message: ChatBubbleMessage) => {
      const confirmed = await confirmAsync({
        title: '메시지를 삭제할까요?',
        message: '삭제한 메시지는 되돌릴 수 없고, 상대 화면에도 삭제된 메시지로 보여요.',
        confirmLabel: '삭제',
        destructive: true,
      });
      if (!confirmed) return;
      try {
        await remove(message.id);
        onError(null);
        // 고치던 메시지를 지웠으면 수정도 끝낸다.
        setEditing((current) => (current?.id === message.id ? null : current));
      } catch (cause) {
        onError(`메시지를 삭제하지 못했어요. ${cause instanceof Error ? cause.message : ''}`);
      }
    },
    [remove, onError],
  );

  // 삭제 가능 시간(5분)은 메뉴를 여는 시각을 기준으로 본다 — 지난 메시지는 삭제 항목을 숨긴다.
  const openMenu = useCallback(
    (message: ChatBubbleMessage) => {
      const options: ActionSheetOption[] = [];
      if (canEditChatMessage(message)) {
        options.push({
          label: '수정',
          onPress: () => setEditing({ id: message.id, content: message.content }),
        });
      }
      if (canDeleteChatMessage(message, new Date())) {
        options.push({
          label: '삭제',
          destructive: true,
          onPress: () => void removeMessage(message),
        });
      }
      if (options.length > 0) setMenuOptions(options);
    },
    [removeMessage],
  );
  const closeMenu = useCallback(() => setMenuOptions([]), []);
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

  return {
    isMenuOpen: menuOptions.length > 0,
    menuOptions,
    openMenu,
    closeMenu,
    editing,
    cancelEdit,
    submit,
  };
}
