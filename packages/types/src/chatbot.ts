import { z } from 'zod';

import { chatRoomSchema } from './chat';

/** 서버 `LocalDateTime` 문자열(시간대 없음). 기기 시각으로는 `@taekbae/utils` 의 `localDateTimeToDate` 로 읽는다. */
const serverDateTimeSchema = z.iso.datetime({ local: true });

/** 담당자 연결 대상. 학생부(학생생활안전부) / 학생회 / VOID(서비스 문의). */
export const chatbotHandoffTargetSchema = z.enum([
  'STUDENT_AFFAIRS',
  'STUDENT_COUNCIL',
  'VOID_TEAM',
]);

/**
 * 상담 상태. ACTIVE: 챗봇과 대화 중 / HANDED_OFF: 담당자 채팅으로 연결됨 / CLOSED: 새 상담 시작으로 닫힘.
 * 응답에서는 문자열로 받는다(`chatbotSessionSchema.status` 참고).
 */
export const chatbotSessionStatusSchema = z.enum(['ACTIVE', 'HANDED_OFF', 'CLOSED']);

/**
 * 챗봇이 답하지 못한 이유(대체 답변). 화면은 이유와 상관없이 `content` 를 그대로 보이고 연결 버튼을 켠다.
 * NOT_CONFIGURED / DAILY_LIMIT / RATE_LIMITED / TIMEOUT / UPSTREAM_ERROR / INVALID_RESPONSE / TOOL_LIMIT
 */
export const chatbotFallbackReasonSchema = z.enum([
  'NOT_CONFIGURED',
  'DAILY_LIMIT',
  'RATE_LIMITED',
  'TIMEOUT',
  'UPSTREAM_ERROR',
  'INVALID_RESPONSE',
  'TOOL_LIMIT',
]);

/**
 * 서버에 값이 추가돼도 대화 전체가 에러 화면이 되지 않게 enum 필드는 문자열로 받는다(`chatRoomSchema.type` 과 같은 규칙).
 * 알려진 값은 위의 `chatbot*Schema` enum 이다.
 */
export const chatbotSessionSchema = z.object({
  id: z.number(),
  status: z.string(),
  /** 지금 담당자 연결을 요청할 수 있는지(ACTIVE 일 때만 true). 연결 버튼을 이 값으로 켠다. */
  handoffAvailable: z.boolean(),
  /** HANDED_OFF 일 때만 값이 있다. */
  handoffTarget: z.string().nullish(),
  /** 연결된 1:1 채팅방 id. HANDED_OFF 일 때만 값이 있다. */
  chatRoomId: z.number().nullish(),
  handedOffAt: serverDateTimeSchema.nullish(),
  closedAt: serverDateTimeSchema.nullish(),
  createdAt: serverDateTimeSchema,
});

/** 챗봇이 담당자 연결을 권한 메시지에만 있다. 대체 답변이면 보통 `target`·`summary` 가 null(학생이 고른다). */
export const chatbotHandoffSuggestionSchema = z.object({
  target: z.string().nullish(),
  summary: z.string().nullish(),
});

export const chatbotMessageSchema = z.object({
  id: z.number(),
  /** USER(학생) / ASSISTANT(챗봇) */
  role: z.string(),
  content: z.string(),
  fallbackReason: z.string().nullish(),
  handoffSuggestion: chatbotHandoffSuggestionSchema.nullish(),
  createdAt: serverDateTimeSchema,
});

/** `GET /chatbot/sessions/active` 응답. 진행 중인 상담이 없으면 `session` 이 null(404 아님). */
export const chatbotActiveSessionSchema = z.object({
  session: chatbotSessionSchema.nullish(),
});

/** `GET /chatbot/sessions/{id}/messages` 응답. 메시지는 오래된 것 먼저, 페이지네이션 없음. */
export const chatbotMessageListSchema = z.object({
  session: chatbotSessionSchema,
  messages: z.array(chatbotMessageSchema),
});

/** `POST /chatbot/sessions/{id}/messages` 응답. 챗봇이 답하지 못해도 201 이고 `reply.fallbackReason` 이 있다. */
export const chatbotReplySchema = z.object({
  session: chatbotSessionSchema,
  userMessage: chatbotMessageSchema,
  reply: chatbotMessageSchema,
});

/** `POST /chatbot/sessions/{id}/handoff` 응답. `room.id` 로 기존 채팅 화면을 연다. */
export const chatbotHandoffResultSchema = z.object({
  session: chatbotSessionSchema,
  room: chatRoomSchema,
  /** 이미 같은 대상에게 연결돼 있었으면 true(요약 메시지를 다시 보내지 않았다). */
  alreadyHandedOff: z.boolean(),
});

/** `GET /chatbot/handoff/assignees?target=` 응답. 지금 연결할 수 있는 담당자. 없으면 빈 배열. */
export const chatbotAssigneeListSchema = z.object({
  assignees: z.array(z.object({ id: z.number(), name: z.string() })),
});

/** 서버 검증과 같은 질문 최대 길이 */
export const CHATBOT_QUESTION_MAX_LENGTH = 500;
/** 서버 검증과 같은 상담 요약 최대 길이 */
export const CHATBOT_SUMMARY_MAX_LENGTH = 900;

/** `POST /chatbot/sessions/{id}/messages` 요청. 서버 검증과 같은 규칙. */
export const sendChatbotMessageRequestSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, '질문 내용을 입력해주세요.')
    .max(
      CHATBOT_QUESTION_MAX_LENGTH,
      `질문은 ${CHATBOT_QUESTION_MAX_LENGTH}자까지 입력할 수 있습니다.`,
    ),
});

/**
 * `POST /chatbot/sessions/{id}/handoff` 요청. `summary` 를 비우면 서버가 챗봇 요약(없으면 최근 질문)으로 만든다.
 */
export const chatbotHandoffRequestSchema = z.object({
  target: chatbotHandoffTargetSchema,
  /** 학생이 고른 담당자. 생략하면 서버가 고른다. */
  assigneeId: z.number().optional(),
  summary: z
    .string()
    .trim()
    .max(
      CHATBOT_SUMMARY_MAX_LENGTH,
      `상담 요약은 ${CHATBOT_SUMMARY_MAX_LENGTH}자까지 입력할 수 있습니다.`,
    )
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type ChatbotHandoffTarget = z.infer<typeof chatbotHandoffTargetSchema>;
export type ChatbotSessionStatus = z.infer<typeof chatbotSessionStatusSchema>;
export type ChatbotFallbackReason = z.infer<typeof chatbotFallbackReasonSchema>;
export type ChatbotSession = z.infer<typeof chatbotSessionSchema>;
export type ChatbotHandoffSuggestion = z.infer<typeof chatbotHandoffSuggestionSchema>;
export type ChatbotMessage = z.infer<typeof chatbotMessageSchema>;
export type ChatbotActiveSession = z.infer<typeof chatbotActiveSessionSchema>;
export type ChatbotMessageList = z.infer<typeof chatbotMessageListSchema>;
export type ChatbotAssigneeList = z.infer<typeof chatbotAssigneeListSchema>;
export type ChatbotReply = z.infer<typeof chatbotReplySchema>;
export type ChatbotHandoffResult = z.infer<typeof chatbotHandoffResultSchema>;
export type ChatbotHandoffRequest = z.input<typeof chatbotHandoffRequestSchema>;
