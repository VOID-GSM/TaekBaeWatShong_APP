import { z } from 'zod';

/**
 * 서버 `LocalDateTime` 문자열. 시간대 표기가 없다(`2026-07-06T15:30:00.123456`).
 * 기기 시각으로 바꿀 때는 `@taekbae/utils` 의 `localDateTimeToDate` 를 쓴다(report 와 같은 규칙).
 */
const serverDateTimeSchema = z.iso.datetime({ local: true });

/**
 * 방 종류. DRIVER: 관리자(택배기사) ↔ 학생·선생님, CLIENT: 학생 ↔ 선생님.
 * 응답에서는 문자열로 받는다(`chatRoomSchema.type` 참고).
 */
export const chatRoomTypeSchema = z.enum(['DRIVER', 'CLIENT']);

/**
 * 채팅 목록은 한 건만 형식이 달라도 전체가 에러 화면이 되므로, 서버에 값이 추가돼도 구버전 앱이 깨지지 않게
 * `role`·`type` 은 문자열로 받는다(`parcelSchema.status` 와 같은 규칙). 모르는 값은 화면에서 기본 처리한다.
 * 알려진 값: `STUDENT`·`TEACHER`·`ADMIN`
 */
export const chatPartnerSchema = z.object({
  id: z.number(),
  name: z.string(),
  role: z.string(),
  studentNumber: z.string().nullish(),
});

/** `GET /chat/rooms/{roomId}`, `POST /chat/rooms` 응답. */
export const chatRoomSchema = z.object({
  id: z.number(),
  /** 화면에서 쓰지 않는다. 알려진 값은 `chatRoomTypeSchema`. */
  type: z.string(),
  partner: chatPartnerSchema,
  lastMessage: z.string().nullish(),
  lastMessageAt: serverDateTimeSchema.nullish(),
  /** 마지막 메시지가 삭제된 메시지인지. 목록 미리보기를 `삭제된 메시지입니다` 로 바꾼다. */
  isLastMessageDeleted: z.boolean().nullish(),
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
  /** 수정된 메시지인지. 수정 API 이전 서버는 보내지 않으므로 없으면 수정 안 됨으로 본다. */
  isEdited: z.boolean().nullish(),
  /** 마지막으로 수정한 시각. 수정하지 않았으면 없다. */
  updatedAt: serverDateTimeSchema.nullish(),
  /** 삭제된(soft delete) 메시지인지. 삭제된 자리에는 `삭제된 메시지입니다` 를 보여 준다. */
  isDeleted: z.boolean().nullish(),
});

/** 내 메시지는 보낸 뒤 이 시간(분) 안에만 지울 수 있다. 서버도 같은 기준으로 검증한다. */
export const CHAT_MESSAGE_DELETABLE_MINUTES = 5;

/** `GET /chat/rooms/{roomId}/messages` 응답. 최신 메시지가 앞에 온다. */
export const chatMessageListSchema = z.object({
  messages: z.array(chatMessageSchema),
  /** 더 오래된 메시지를 받을 때 `cursor` 로 넘긴다. 없으면 마지막 페이지. */
  nextCursor: z.number().nullish(),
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

const chatMessageContentSchema = z
  .string()
  .trim()
  .min(1, '메시지 내용을 입력해주세요.')
  .max(1000, '메시지는 1000자까지 입력할 수 있습니다.');

/** `POST /chat/rooms/{roomId}/messages` 요청. 서버 검증과 같은 규칙. */
export const sendChatMessageRequestSchema = z.object({ content: chatMessageContentSchema });

/** `PATCH /chat/rooms/{roomId}/messages/{messageId}` 요청. 보낼 때와 같은 규칙. */
export const editChatMessageRequestSchema = z.object({ content: chatMessageContentSchema });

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
export type ChatReadResult = z.infer<typeof chatReadResultSchema>;
export type SendChatMessageRequest = z.infer<typeof sendChatMessageRequestSchema>;
export type EditChatMessageRequest = z.infer<typeof editChatMessageRequestSchema>;
