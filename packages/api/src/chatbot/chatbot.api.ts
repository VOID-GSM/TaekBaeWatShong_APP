import {
  chatbotActiveSessionSchema,
  chatbotAssigneeListSchema,
  type ChatbotHandoffRequest,
  chatbotHandoffRequestSchema,
  chatbotHandoffResultSchema,
  type ChatbotHandoffTarget,
  chatbotMessageListSchema,
  chatbotReplySchema,
  chatbotSessionSchema,
  sendChatbotMessageRequestSchema,
} from '@taekbae/types';

import { api, ApiError, parseResponse } from '../client';

/**
 * 질문 전송은 서버가 답변을 기다렸다 돌려주는 동기 API 라 최대 약 25초 걸린다(SERVER#75).
 * 앱 기본 타임아웃(10초)이면 정상 답변도 실패로 보이므로 이 요청만 늘린다.
 */
export const CHATBOT_REPLY_TIMEOUT = 30_000;

/** 새 상담을 시작한다. 진행 중인 기존 상담은 서버가 CLOSED 로 바꾼다. */
export async function createChatbotSession() {
  const { data } = await api().post('/chatbot/sessions');
  return parseResponse(chatbotSessionSchema, data);
}

/** 진행 중인 상담. 없으면 `session` 이 null. */
export async function fetchActiveChatbotSession() {
  const { data } = await api().get('/chatbot/sessions/active');
  return parseResponse(chatbotActiveSessionSchema, data);
}

/** 상담의 메시지 전체(오래된 것 먼저). */
export async function fetchChatbotMessages(sessionId: number) {
  const { data } = await api().get(`/chatbot/sessions/${sessionId}/messages`);
  return parseResponse(chatbotMessageListSchema, data);
}

export async function sendChatbotMessage(sessionId: number, content: string) {
  const body = sendChatbotMessageRequestSchema.safeParse({ content });
  if (!body.success) {
    throw new ApiError(body.error.issues[0]?.message ?? '질문을 확인해 주세요.');
  }
  const { data } = await api().post(`/chatbot/sessions/${sessionId}/messages`, body.data, {
    timeout: CHATBOT_REPLY_TIMEOUT,
  });
  return parseResponse(chatbotReplySchema, data);
}

/** 지금 연결할 수 있는 담당자. 본인과 차단 관계인 사람은 빠진다. */
export async function fetchChatbotAssignees(target: ChatbotHandoffTarget) {
  const { data } = await api().get('/chatbot/handoff/assignees', { params: { target } });
  return parseResponse(chatbotAssigneeListSchema, data);
}

export async function handoffChatbotSession(sessionId: number, request: ChatbotHandoffRequest) {
  const body = chatbotHandoffRequestSchema.safeParse(request);
  if (!body.success) {
    throw new ApiError(body.error.issues[0]?.message ?? '연결 요청을 확인해 주세요.');
  }
  const { data } = await api().post(`/chatbot/sessions/${sessionId}/handoff`, body.data);
  return parseResponse(chatbotHandoffResultSchema, data);
}
