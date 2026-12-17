import type { ChatbotMessage } from '@taekbae/types';
import { localDateTimeToDate } from '@taekbae/utils';

import {
  type ChatbotMessageView,
  type HandoffSuggestionView,
  toHandoffTarget,
} from '../model/chatbot';

/** 서버 메시지(오래된 것 먼저)를 말풍선 목록으로 바꾼다. 순서는 그대로 둔다. */
export function toChatbotMessages(messages: readonly ChatbotMessage[]): ChatbotMessageView[] {
  return messages.map((message) => {
    const suggestion = message.handoffSuggestion;
    return {
      id: message.id,
      content: message.content,
      // 모르는 역할은 챗봇 쪽(왼쪽)으로 보여 준다.
      isMine: message.role === 'USER',
      createdAt: localDateTimeToDate(message.createdAt) ?? new Date(message.createdAt),
      isFallback: message.fallbackReason != null,
      handoffSuggestion: suggestion
        ? { target: toHandoffTarget(suggestion.target), summary: suggestion.summary ?? '' }
        : undefined,
    };
  });
}

/** 마지막 메시지가 연결을 권한 챗봇 답변이면 그 권유를 돌려준다. 대화가 이어졌으면 지난 권유는 보이지 않는다. */
export function findLatestHandoffSuggestion(
  messages: readonly ChatbotMessageView[],
): HandoffSuggestionView | undefined {
  const last = messages.at(-1);
  if (!last || last.isMine) return undefined;
  return last.handoffSuggestion;
}

/**
 * 연결 시트의 기본값. 대화 중 가장 최근 권유의 대상·요약을 쓴다(요약이 빈 권유는 건너뛴다).
 * 권유가 없으면 빈 요약 — 비워 보내면 서버가 최근 질문으로 요약을 만든다.
 */
export function findHandoffDefaults(
  messages: readonly ChatbotMessageView[],
): HandoffSuggestionView {
  const suggestion = messages.findLast(
    (message) => message.handoffSuggestion?.summary,
  )?.handoffSuggestion;
  return { target: suggestion?.target, summary: suggestion?.summary ?? '' };
}
