import { CHAT_MESSAGE_DELETABLE_MINUTES } from '@taekbae/types';

import type { ChatBubbleMessage } from '../model/chat-message';

/** 삭제된 메시지 자리와 채팅 목록 미리보기에 보이는 문구 */
export const DELETED_MESSAGE_TEXT = '삭제된 메시지입니다';

/** 내 메시지는 지우지 않았고 보낸 지 5분이 안 됐을 때만 지울 수 있다. 서버도 같은 기준으로 검증한다. */
export function canDeleteChatMessage(message: ChatBubbleMessage, now: Date = new Date()): boolean {
  if (!message.isMine || message.isDeleted) return false;
  return now.getTime() - message.createdAt.getTime() < CHAT_MESSAGE_DELETABLE_MINUTES * 60_000;
}

/** 지운 메시지는 고칠 수 없다. */
export function canEditChatMessage(message: ChatBubbleMessage): boolean {
  return message.isMine && !message.isDeleted;
}
