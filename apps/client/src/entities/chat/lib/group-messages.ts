import type { ChatBubbleItem, ChatBubbleMessage } from '../model/chat-message';

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isSameMinute(a: Date, b: Date): boolean {
  return isSameDay(a, b) && a.getHours() === b.getHours() && a.getMinutes() === b.getMinutes();
}

/** 앞뒤 메시지가 같은 사람이 같은 날 보낸 것인지. 날짜가 바뀌면 날짜 구분선이 들어가 묶음을 끊는다. */
function isSameGroup(a: ChatBubbleMessage | undefined, b: ChatBubbleMessage | undefined): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    a.isMine === b.isMine &&
    isSameDay(a.createdAt, b.createdAt)
  );
}

/** 오래된 순 메시지에 묶음 위치와 시간 표시 여부를 붙인다. 순서는 그대로 둔다. */
export function toChatBubbleItems(messages: readonly ChatBubbleMessage[]): ChatBubbleItem[] {
  return messages.map((message, index) => {
    const prev = messages[index - 1];
    const next = messages[index + 1];
    const continuesToNext = isSameGroup(message, next);
    return {
      message,
      isFirstInGroup: !isSameGroup(prev, message),
      isLastInGroup: !continuesToNext,
      showTime: !(continuesToNext && next && isSameMinute(message.createdAt, next.createdAt)),
    };
  });
}
