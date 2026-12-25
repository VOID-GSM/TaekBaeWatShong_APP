import { z } from 'zod';

/**
 * 서버 `LocalDateTime` 문자열. 시간대 표기가 없다(`2026-07-06T15:30:00.123456`).
 * 기기 시각으로 바꿀 때는 `@taekbae/utils` 의 `localDateTimeToDate` 를 쓴다(report 와 같은 규칙).
 */
const serverDateTimeSchema = z.iso.datetime({ local: true });

/**
 * 방 종류. STAFF: 학생생활안전부 관리자 ↔ 학생·선생님, CLIENT: 학생 ↔ 선생님,
 * COUNCIL: 학생 ↔ 학생회 학생(챗봇 연결로만 생김. 둘 다 학생이면 서로의 학번이 null 로 온다 — SERVER#75).
 * 택배기사(`adminType` DRIVER)는 채팅을 쓸 수 없다. 서버가 예전 `DRIVER` 를 `STAFF` 로 바꿨다(SERVER#66).
 * 응답에서는 문자열로 받는다(`chatRoomSchema.type` 참고).
 */
export const chatRoomTypeSchema = z.enum(['STAFF', 'CLIENT', 'COUNCIL']);

/**
 * 채팅 목록은 한 건만 형식이 달라도 전체가 에러 화면이 되므로, 서버에 값이 추가돼도 구버전 앱이 깨지지 않게
 * `role`·`type` 은 문자열로 받는다(`parcelSchema.status` 와 같은 규칙). 모르는 값은 화면에서 기본 처리한다.
 * 알려진 값: `role` 은 `STUDENT`·`TEACHER`·`ADMIN`, `adminType` 은 `STAFF`·`DRIVER`(`adminTypeSchema`).
 */
export const chatPartnerSchema = z.object({
  id: z.number(),
  name: z.string(),
  role: z.string(),
  /** 관리자 유형. `ADMIN` 이 아니면 `null`. 이 필드가 없던 구버전 서버 응답도 받도록 생략을 허용한다. */
  adminType: z.string().nullish(),
  studentNumber: z.string().nullish(),
  /**
   * VOID(서비스 개발팀) 계정인지. 이 계정도 `ADMIN`·`STAFF` 라 이 값으로만 학생생활안전부 선생님과 구분된다.
   * 이 필드가 없는 구버전 서버 응답도 받도록 생략을 허용한다(그때는 학생생활안전부로 보인다).
   */
  voidTeam: z.boolean().optional(),
  /**
   * 탈퇴한 사용자인지. true 면 `name` 이 "탈퇴한 사용자"로 오고, 그 방에는 메시지를 보낼 수 없다(서버 403).
   * 이 필드가 없는 구버전 서버 응답도 받도록 기본값 false.
   */
  withdrawn: z.boolean().optional().default(false),
  /**
   * 내가 이 상대를 차단했는지. true 면 그 방에는 메시지를 보낼 수 없다(서버 403).
   * 서버 API 확정 전 가정한 필드라, 없는 응답도 받도록 기본값 false.
   */
  blocked: z.boolean().optional().default(false),
});

/** `GET /chat/rooms/{roomId}`, `POST /chat/rooms` 응답. */
export const chatRoomSchema = z.object({
  id: z.number(),
  /** 알려진 값은 `chatRoomTypeSchema`. 학생회 상담방(COUNCIL)만 상대 꼬리표를 바꿔 보여 준다. */
  type: z.string(),
  partner: chatPartnerSchema,
  lastMessage: z.string().nullish(),
  lastMessageAt: serverDateTimeSchema.nullish(),
  unreadCount: z.number(),
  createdAt: serverDateTimeSchema,
});

/** `GET /chat/rooms` 응답. */
export const chatRoomListSchema = z.object({
  totalUnreadCount: z.number(),
  rooms: z.array(chatRoomSchema),
});

export const chatMessageSchema = z.object({
  id: z.number(),
  roomId: z.number(),
  senderId: z.number(),
  senderName: z.string(),
  content: z.string(),
  isMine: z.boolean(),
  isRead: z.boolean(),
  createdAt: serverDateTimeSchema,
});

/** `GET /chat/rooms/{roomId}/messages` 응답. 최신 메시지가 앞에 온다. */
export const chatMessageListSchema = z.object({
  messages: z.array(chatMessageSchema),
  /** 더 오래된 메시지를 받을 때 `cursor` 로 넘긴다. 없으면 마지막 페이지. */
  nextCursor: z.number().nullish(),
});

/**
 * STOMP `/user/queue/chat` 로 오는 실시간 이벤트(서버 `docs/CHAT-REALTIME.md`). 값은 받는 사람 기준이다.
 * - `MESSAGE`: 메시지가 저장됐다(보낸 사람도 받는다). `message` 가 있다.
 * - `READ`: `readerId` 가 그 방의 메시지를 읽었다.
 * 안 읽은 수가 `null` 이면 이 이벤트로 내 안 읽은 수가 바뀌지 않았다는 뜻이다. 값은 근사값이라 목록은 다시 받아 맞춘다.
 * 모르는 `type` 도 받는다 — 서버가 이벤트를 늘려도 연결이 끊기지 않게, 처리하는 쪽에서 무시한다.
 */
export const chatRealtimeEventSchema = z.object({
  type: z.string(),
  roomId: z.number(),
  message: chatMessageSchema.nullish(),
  readerId: z.number().nullish(),
  unreadCount: z.number().nullish(),
  totalUnreadCount: z.number().nullish(),
});

/** `GET /chat/partners` 응답. */
export const chatPartnerListSchema = z.object({
  partners: z.array(chatPartnerSchema),
  hasNext: z.boolean(),
});

/** `PATCH /chat/rooms/{roomId}/read` 응답. */
export const chatReadResultSchema = z.object({
  roomId: z.number(),
  readCount: z.number(),
  unreadCount: z.number(),
});

/** `POST /chat/rooms/{roomId}/messages` 요청. 서버 검증과 같은 규칙. */
export const sendChatMessageRequestSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, '메시지 내용을 입력해주세요.')
    .max(1000, '메시지는 1000자까지 입력할 수 있습니다.'),
});

/** 메시지 신고 사유. 욕설·비방 / 음란·성적 / 스팸·광고 / 개인정보 노출 / 기타 */
export const chatMessageReportReasonSchema = z.enum([
  'ABUSE',
  'SEXUAL',
  'SPAM',
  'PERSONAL_INFO',
  'OTHER',
]);

/** `POST /chat/messages/{messageId}/reports` 요청(서버 API 확정 전 가정). */
export const reportChatMessageRequestSchema = z.object({
  reason: chatMessageReportReasonSchema,
});

/** 채팅 신고 처리 상태. RECEIVED: 접수(처리 전), RESOLVED: 처리 완료, REJECTED: 기각 */
export const chatReportStatusSchema = z.enum(['RECEIVED', 'RESOLVED', 'REJECTED']);

/**
 * 서버 `ChatReportResponse` — 관리자가 보는 채팅 신고 한 건(학생생활안전부 전용).
 * 목록은 한 건만 형식이 달라도 전체가 실패하므로 `reason`·`status`·시각은 문자열로 받는다.
 */
export const chatReportSchema = z.object({
  id: z.number(),
  /** 신고 사유. 화면에는 서버가 함께 주는 `reasonDescription` 을 보여 준다. */
  reason: z.string(),
  reasonDescription: z.string(),
  /** 신고자가 적은 추가 설명 */
  detail: z.string().nullish(),
  /** 알려진 값은 `chatReportStatusSchema`. */
  status: z.string(),
  reporter: chatPartnerSchema,
  message: z.object({
    id: z.number(),
    roomId: z.number(),
    sender: chatPartnerSchema,
    /** 숨긴 뒤에도 관리자에게는 원래 내용이 온다. */
    content: z.string(),
    hidden: z.boolean(),
    createdAt: z.string(),
  }),
  /** 마지막으로 처리한 관리자 이름·시각. 처리 전이면 null. */
  processedByName: z.string().nullish(),
  processedAt: z.string().nullish(),
  createdAt: z.string(),
});

/** `GET /chat/reports` 응답. 최근에 접수된 순. */
export const chatReportListSchema = z.object({
  reports: z.array(chatReportSchema),
});

/** `POST /chat/blocks` 요청(서버 API 확정 전 가정). */
export const blockChatUserRequestSchema = z.object({
  userId: z.number(),
});

export interface ChatMessageListParams {
  cursor?: number;
  size?: number;
}

export interface ChatPartnerListParams {
  keyword?: string;
  page?: number;
  size?: number;
}

export type ChatRoomType = z.infer<typeof chatRoomTypeSchema>;
export type ChatPartner = z.infer<typeof chatPartnerSchema>;
export type ChatRoom = z.infer<typeof chatRoomSchema>;
export type ChatRoomList = z.infer<typeof chatRoomListSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatMessageList = z.infer<typeof chatMessageListSchema>;
export type ChatPartnerList = z.infer<typeof chatPartnerListSchema>;
export type ChatRealtimeEvent = z.infer<typeof chatRealtimeEventSchema>;
export type ChatReadResult = z.infer<typeof chatReadResultSchema>;
export type SendChatMessageRequest = z.infer<typeof sendChatMessageRequestSchema>;
export type ChatMessageReportReason = z.infer<typeof chatMessageReportReasonSchema>;
export type ReportChatMessageRequest = z.infer<typeof reportChatMessageRequestSchema>;
export type BlockChatUserRequest = z.infer<typeof blockChatUserRequestSchema>;
export type ChatReportStatus = z.infer<typeof chatReportStatusSchema>;
export type ChatReport = z.infer<typeof chatReportSchema>;

/** `GET /chat/reports` 쿼리. 생략하면 전체. */
export type ChatReportListParams = { status?: ChatReportStatus };

/**
 * `PATCH /chat/reports/{reportId}` 요청. `hideMessage` 는 `status` 가 RESOLVED 일 때만 true 로 보낼 수 있고,
 * 한 번 숨긴 메시지는 되돌릴 수 없다.
 */
export interface ChatReportProcessRequest {
  status: ChatReportStatus;
  hideMessage: boolean;
}
