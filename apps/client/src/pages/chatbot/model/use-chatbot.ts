import { type ApiError, chatbotQueries, useCreateChatbotSessionMutation } from '@taekbae/api';
import type { ChatbotSession } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { type ChatbotMessageView, toChatbotMessages } from '@/entities/chatbot';

const NO_MESSAGES: ChatbotMessageView[] = [];

export interface UseChatbotResult {
  /** 진행 중인 상담. 없으면 첫 질문(또는 연결) 때 만든다. */
  session: ChatbotSession | null;
  /** 오래된 것 → 최신 */
  messages: ChatbotMessageView[];
  /** 첫 로딩 중(데이터도 에러도 없음) */
  isPending: boolean;
  error: ApiError | null;
  refetch: () => void;
  /** 진행 중인 상담 id. 없으면 새로 만든다 — 동시에 불려도 한 번만 만든다. */
  ensureSession: () => Promise<number>;
  /** 지금 상담을 닫고 새 상담을 시작한다. 연타는 무시한다. */
  startNewSession: () => Promise<void>;
  isStartingNew: boolean;
}

/**
 * 챗봇 상담 화면의 데이터. 진행 중인 상담(없으면 null)과 그 대화를 받는다.
 * 답변은 질문 응답으로 바로 붙으므로 폴링하지 않는다.
 */
export function useChatbot(): UseChatbotResult {
  const activeQuery = useQuery(chatbotQueries.activeSession());
  const session = activeQuery.data?.session ?? null;
  const sessionId = session?.id;
  const messagesQuery = useQuery({
    ...chatbotQueries.messages(sessionId ?? 0),
    enabled: sessionId !== undefined,
    select: (data) => toChatbotMessages(data.messages),
  });

  const { mutateAsync: createSession, isPending: isCreating } = useCreateChatbotSessionMutation();
  // '상담 시작'을 연달아 누르면 진행 중 상담이 2개 생길 수 있어(SERVER#75) 만드는 요청을 하나로 묶는다.
  const creatingRef = useRef<Promise<ChatbotSession> | null>(null);
  const create = useCallback(() => {
    creatingRef.current ??= createSession().finally(() => {
      creatingRef.current = null;
    });
    return creatingRef.current;
  }, [createSession]);

  const ensureSession = useCallback(async () => {
    if (sessionId !== undefined) return sessionId;
    return (await create()).id;
  }, [sessionId, create]);

  const startNewSession = useCallback(async () => {
    await create();
  }, [create]);

  const { refetch: refetchActive } = activeQuery;
  const { refetch: refetchMessages } = messagesQuery;
  const refetch = useCallback(() => {
    void refetchActive();
    if (sessionId !== undefined) void refetchMessages();
  }, [refetchActive, refetchMessages, sessionId]);

  const hasActive = activeQuery.data !== undefined;
  const hasMessages = sessionId === undefined || messagesQuery.data !== undefined;
  const hasData = hasActive && hasMessages;
  // 백그라운드 재조회가 실패해도 이미 받은 데이터가 있으면 에러로 보지 않는다.
  const error = hasData ? null : (activeQuery.error ?? messagesQuery.error ?? null);

  return {
    session,
    messages: messagesQuery.data ?? NO_MESSAGES,
    isPending: !hasData && error === null,
    error,
    refetch,
    ensureSession,
    startNewSession,
    isStartingNew: isCreating,
  };
}
