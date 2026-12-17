import type {
  ChatbotHandoffResult,
  ChatbotHandoffTarget,
  ChatbotReply,
  ChatbotSession,
} from '@taekbae/types';
import {
  hashKey,
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import { chatKeys } from '../chat/chat.keys';
import type { ApiError } from '../client';
import {
  createChatbotSession,
  fetchActiveChatbotSession,
  fetchChatbotAssignees,
  fetchChatbotMessages,
  handoffChatbotSession,
  sendChatbotMessage,
} from './chatbot.api';
import { chatbotKeys } from './chatbot.keys';

export const chatbotQueries = {
  assignees: (target: ChatbotHandoffTarget) =>
    queryOptions({
      queryKey: chatbotKeys.assignees(target),
      queryFn: () => fetchChatbotAssignees(target),
    }),
  activeSession: () =>
    queryOptions({ queryKey: chatbotKeys.activeSession(), queryFn: fetchActiveChatbotSession }),
  messages: (sessionId: number) =>
    queryOptions({
      queryKey: chatbotKeys.messages(sessionId),
      queryFn: () => fetchChatbotMessages(sessionId),
    }),
};

/**
 * 새 상담을 시작한다. 받은 상담을 진행 중 상담·빈 대화로 캐시에 넣어 바로 질문할 수 있게 하고,
 * 이전 상담의 대화는 캐시에서 지운다.
 */
export function useCreateChatbotSessionMutation(): UseMutationResult<
  ChatbotSession,
  ApiError,
  void
> {
  const queryClient = useQueryClient();
  return useMutation<ChatbotSession, ApiError, void>({
    mutationFn: createChatbotSession,
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: chatbotKeys.activeSession(), exact: true });
      queryClient.setQueryData(chatbotQueries.activeSession().queryKey, { session });
      queryClient.setQueryData(chatbotQueries.messages(session.id).queryKey, {
        session,
        messages: [],
      });
      const keep = [chatbotKeys.activeSession(), chatbotKeys.messages(session.id)].map(hashKey);
      queryClient.removeQueries({
        queryKey: chatbotKeys.sessions(),
        predicate: (query) => !keep.includes(query.queryHash),
      });
    },
  });
}

export interface SendChatbotMessageVariables {
  sessionId: number;
  content: string;
}

/**
 * 챗봇에게 질문한다. 답변(또는 대체 답변)이 오면 질문·답변을 대화 끝에 붙인다.
 * 실패해도 서버가 질문·답변을 저장했을 수 있으므로(앱 타임아웃, 409 답변 중) 대화와 상담을 다시 받는다.
 */
export function useSendChatbotMessageMutation(): UseMutationResult<
  ChatbotReply,
  ApiError,
  SendChatbotMessageVariables
> {
  const queryClient = useQueryClient();
  return useMutation<ChatbotReply, ApiError, SendChatbotMessageVariables>({
    mutationFn: ({ sessionId, content }) => sendChatbotMessage(sessionId, content),
    onSuccess: async ({ session, userMessage, reply }, { sessionId }) => {
      const messagesKey = chatbotQueries.messages(sessionId).queryKey;
      await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
      queryClient.setQueryData(messagesKey, (prev) => {
        const added = new Set([userMessage.id, reply.id]);
        const kept = (prev?.messages ?? []).filter(({ id }) => !added.has(id));
        return { session, messages: [...kept, userMessage, reply] };
      });
      queryClient.setQueryData(chatbotQueries.activeSession().queryKey, (prev) =>
        prev?.session?.id === session.id ? { session } : prev,
      );
    },
    onError: (_error, { sessionId }) => {
      void queryClient.invalidateQueries({
        queryKey: chatbotKeys.messages(sessionId),
        exact: true,
      });
      void queryClient.invalidateQueries({ queryKey: chatbotKeys.activeSession(), exact: true });
    },
  });
}

export interface HandoffChatbotVariables {
  sessionId: number;
  target: ChatbotHandoffTarget;
  /** 학생이 고른 담당자. 생략하면 서버가 고른다. */
  assigneeId?: number;
  /** 담당자에게 보낼 상담 요약. 비우면 서버가 챗봇 요약(없으면 최근 질문)으로 만든다. */
  summary?: string;
}

/** 상담을 담당자와의 1:1 채팅방으로 연결한다. 상담은 진행 중이 아니게 되고 채팅 목록에 방이 생긴다. */
export function useHandoffChatbotMutation(): UseMutationResult<
  ChatbotHandoffResult,
  ApiError,
  HandoffChatbotVariables
> {
  const queryClient = useQueryClient();
  return useMutation<ChatbotHandoffResult, ApiError, HandoffChatbotVariables>({
    mutationFn: ({ sessionId, ...request }) => handoffChatbotSession(sessionId, request),
    // 연결된 방 화면이 바로 열리도록 방은 캐시에 넣고, 나머지 재조회는 기다리지 않는다.
    onSuccess: ({ room }, { sessionId }) => {
      queryClient.setQueryData(chatKeys.room(room.id), room);
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(room.id), exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
      void queryClient.invalidateQueries({ queryKey: chatbotKeys.activeSession(), exact: true });
      void queryClient.invalidateQueries({
        queryKey: chatbotKeys.messages(sessionId),
        exact: true,
      });
    },
  });
}
