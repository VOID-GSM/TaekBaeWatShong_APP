import type { ChatMessage, ChatPartnerListParams, ChatReadResult, ChatRoom } from '@taekbae/types';
import {
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '../client';
import {
  createChatRoom,
  deleteChatMessage,
  editChatMessage,
  fetchChatMessages,
  fetchChatPartners,
  fetchChatRoom,
  fetchChatRooms,
  markChatRoomRead,
  sendChatMessage,
} from './chat.api';
import { chatKeys } from './chat.keys';

/**
 * 서버의 STOMP 웹소켓(`/user/queue`) 연동 전까지 화면이 열려 있는 동안 주기적으로 다시 받는다(ms).
 * 웹소켓 연동은 후속 작업으로 남겨 둔다.
 */
export const CHAT_POLL_INTERVAL = { rooms: 10_000, messages: 5_000 } as const;

/** 한 번에 받는 메시지 수(서버 최대값). 더 오래된 메시지 불러오기는 아직 없다. */
const MESSAGE_PAGE_SIZE = 100;

export const chatQueries = {
  rooms: () => queryOptions({ queryKey: chatKeys.rooms(), queryFn: fetchChatRooms }),
  room: (roomId: number) =>
    queryOptions({ queryKey: chatKeys.room(roomId), queryFn: () => fetchChatRoom(roomId) }),
  messages: (roomId: number) =>
    queryOptions({
      queryKey: chatKeys.messages(roomId),
      queryFn: () => fetchChatMessages(roomId, { size: MESSAGE_PAGE_SIZE }),
    }),
  partners: (params: ChatPartnerListParams = {}) =>
    queryOptions({
      queryKey: chatKeys.partners(params),
      queryFn: () => fetchChatPartners(params),
    }),
};

export interface SendChatMessageVariables {
  roomId: number;
  content: string;
}

/** 채팅방을 만든다(이미 있으면 그 방). vars 는 상대 user id. */
export function useCreateChatRoomMutation(): UseMutationResult<ChatRoom, ApiError, number> {
  const queryClient = useQueryClient();
  return useMutation<ChatRoom, ApiError, number>({
    mutationFn: createChatRoom,
    // 재조회를 기다리지 않는다. 신고와 연결된 방은 `useStartReportChatMutation` 으로 만든다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
    },
  });
}

export function useSendChatMessageMutation(): UseMutationResult<
  ChatMessage,
  ApiError,
  SendChatMessageVariables
> {
  const queryClient = useQueryClient();
  return useMutation<ChatMessage, ApiError, SendChatMessageVariables>({
    mutationFn: ({ roomId, content }) => sendChatMessage(roomId, content),
    // 보낸 메시지는 응답으로 바로 목록 맨 앞(최신)에 넣고, 재조회는 기다리지 않는다 — 기다리면 재조회가
    // 끝날(실패 시 재시도까지) 때까지 입력이 막힌다. 진행 중인 폴링이 덮어쓰지 않게 먼저 취소한다.
    onSuccess: async (message, { roomId }) => {
      const messagesKey = chatQueries.messages(roomId).queryKey;
      await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
      queryClient.setQueryData(messagesKey, (prev) =>
        prev
          ? { ...prev, messages: [message, ...prev.messages.filter(({ id }) => id !== message.id)] }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: messagesKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
    },
  });
}

export interface EditChatMessageVariables {
  roomId: number;
  messageId: number;
  content: string;
}

export function useEditChatMessageMutation(): UseMutationResult<
  ChatMessage,
  ApiError,
  EditChatMessageVariables
> {
  const queryClient = useQueryClient();
  return useMutation<ChatMessage, ApiError, EditChatMessageVariables>({
    mutationFn: ({ roomId, messageId, content }) => editChatMessage(roomId, messageId, content),
    // 보낼 때처럼 응답으로 그 자리의 메시지를 바로 바꾸고, 진행 중인 폴링이 덮어쓰지 않게 먼저 취소한다.
    // 마지막 메시지를 고쳤을 수 있어 채팅 목록도 다시 받는다.
    onSuccess: async (message, { roomId }) => {
      const messagesKey = chatQueries.messages(roomId).queryKey;
      await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
      queryClient.setQueryData(messagesKey, (prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((item) => (item.id === message.id ? message : item)),
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: messagesKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
    },
  });
}

export interface DeleteChatMessageVariables {
  roomId: number;
  messageId: number;
}

export function useDeleteChatMessageMutation(): UseMutationResult<
  void,
  ApiError,
  DeleteChatMessageVariables
> {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, DeleteChatMessageVariables>({
    mutationFn: ({ roomId, messageId }) => deleteChatMessage(roomId, messageId),
    // 재조회를 기다리지 않고 그 자리를 바로 삭제된 메시지로 바꾼다(서버도 soft delete 라 자리는 남는다).
    // 마지막 메시지를 지웠을 수 있어 채팅 목록도 다시 받는다.
    onSuccess: async (_result, { roomId, messageId }) => {
      const messagesKey = chatQueries.messages(roomId).queryKey;
      await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
      queryClient.setQueryData(messagesKey, (prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.map((item) =>
                item.id === messageId ? { ...item, isDeleted: true } : item,
              ),
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: messagesKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
    },
  });
}

/** 방의 상대 메시지를 읽음으로 바꾼다. vars 는 roomId. */
export function useMarkChatRoomReadMutation(): UseMutationResult<ChatReadResult, ApiError, number> {
  const queryClient = useQueryClient();
  return useMutation<ChatReadResult, ApiError, number>({
    mutationFn: markChatRoomRead,
    // 화면은 같은 메시지에 한 번만 요청하므로, 일시적인 실패로 안 읽음이 남지 않게 횟수를 제한해 재시도한다.
    retry: 2,
    onSuccess: (_result, roomId) => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.room(roomId), exact: true });
    },
  });
}
