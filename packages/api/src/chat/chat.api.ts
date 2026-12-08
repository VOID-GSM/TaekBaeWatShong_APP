import {
  blockChatUserRequestSchema,
  type ChatMessageListParams,
  chatMessageListSchema,
  type ChatMessageReportReason,
  chatMessageSchema,
  type ChatPartnerListParams,
  chatPartnerListSchema,
  chatReadResultSchema,
  chatRoomListSchema,
  chatRoomSchema,
  reportChatMessageRequestSchema,
  sendChatMessageRequestSchema,
} from '@taekbae/types';

import { api, ApiError, parseResponse } from '../client';

export async function fetchChatRooms() {
  const { data } = await api().get('/chat/rooms');
  return parseResponse(chatRoomListSchema, data);
}

export async function fetchChatRoom(roomId: number) {
  const { data } = await api().get(`/chat/rooms/${roomId}`);
  return parseResponse(chatRoomSchema, data);
}

/** 이미 있는 방이면 그 방을, 없으면 새로 만든 방을 돌려준다. */
export async function createChatRoom(partnerId: number) {
  const { data } = await api().post('/chat/rooms', { partnerId });
  return parseResponse(chatRoomSchema, data);
}

export async function fetchChatMessages(roomId: number, params: ChatMessageListParams = {}) {
  const { data } = await api().get(`/chat/rooms/${roomId}/messages`, { params });
  return parseResponse(chatMessageListSchema, data);
}

export async function sendChatMessage(roomId: number, content: string) {
  const body = sendChatMessageRequestSchema.safeParse({ content });
  if (!body.success) {
    throw new ApiError(body.error.issues[0]?.message ?? '메시지를 확인해 주세요.');
  }
  const { data } = await api().post(`/chat/rooms/${roomId}/messages`, body.data);
  return parseResponse(chatMessageSchema, data);
}

export async function markChatRoomRead(roomId: number) {
  const { data } = await api().patch(`/chat/rooms/${roomId}/read`);
  return parseResponse(chatReadResultSchema, data);
}

// 신고·차단 API 는 서버 확정 전 가정한 경로다. 응답 본문은 쓰지 않는다.

export async function reportChatMessage(messageId: number, reason: ChatMessageReportReason) {
  const body = reportChatMessageRequestSchema.parse({ reason });
  await api().post(`/chat/messages/${messageId}/reports`, body);
}

export async function blockChatUser(userId: number) {
  const body = blockChatUserRequestSchema.parse({ userId });
  await api().post('/chat/blocks', body);
}

export async function unblockChatUser(userId: number) {
  await api().delete(`/chat/blocks/${userId}`);
}

export async function fetchChatPartners(params: ChatPartnerListParams = {}) {
  const { data } = await api().get('/chat/partners', { params });
  return parseResponse(chatPartnerListSchema, data);
}
