import type {
  ChatMessage,
  ChatMessageReportReason,
  ChatPartnerListParams,
  ChatReadResult,
  ChatReport,
  ChatReportListParams,
  ChatReportProcessRequest,
  ChatRoom,
} from '@taekbae/types';
import {
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '../client';
import {
  blockChatUser,
  createChatRoom,
  fetchChatMessages,
  fetchChatPartners,
  fetchChatReport,
  fetchChatReports,
  fetchChatRoom,
  fetchChatRooms,
  markChatRoomRead,
  processChatReport,
  reportChatMessage,
  sendChatMessage,
  unblockChatUser,
} from './chat.api';
import { chatKeys } from './chat.keys';

/**
 * 화면이 열려 있는 동안 주기적으로 다시 받는 간격(ms). 실시간 연결이 끊겨 있으면 `rooms`·`messages` 로 자주 받는다.
 * 연결돼 있으면 새 메시지·읽음은 이벤트로 받지만, 이벤트가 없는 변경(관리자가 메시지 숨김 등)과 놓친 이벤트를 위해
 * `connected` 간격으로 느리게 계속 받는다 — `useChatRealtimeConnected()` 로 고른다.
 */
export const CHAT_POLL_INTERVAL = { rooms: 10_000, messages: 5_000, connected: 60_000 } as const;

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
  /** 관리자 — 채팅 신고 목록 */
  reports: (params: ChatReportListParams = {}) =>
    queryOptions({ queryKey: chatKeys.reports(params), queryFn: () => fetchChatReports(params) }),
  /** 관리자 — 채팅 신고 상세 */
  report: (reportId: number) =>
    queryOptions({
      queryKey: chatKeys.report(reportId),
      queryFn: () => fetchChatReport(reportId),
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
    // 실시간 이벤트로 같은 메시지가 와도 id 로 합쳐진다.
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

export interface ReportChatMessageVariables {
  messageId: number;
  reason: ChatMessageReportReason;
}

/** 상대 메시지를 신고한다. 화면에 보이는 데이터는 바뀌지 않아 무효화할 캐시가 없다. */
export function useReportChatMessageMutation(): UseMutationResult<
  void,
  ApiError,
  ReportChatMessageVariables
> {
  return useMutation<void, ApiError, ReportChatMessageVariables>({
    mutationFn: ({ messageId, reason }) => reportChatMessage(messageId, reason),
  });
}

export interface ProcessChatReportVariables extends ChatReportProcessRequest {
  reportId: number;
}

/** 채팅 신고를 처리 완료·기각한다(관리자). */
export function useProcessChatReportMutation(): UseMutationResult<
  ChatReport,
  ApiError,
  ProcessChatReportVariables
> {
  const queryClient = useQueryClient();
  return useMutation<ChatReport, ApiError, ProcessChatReportVariables>({
    mutationFn: ({ reportId, ...request }) => processChatReport(reportId, request),
    // 숨기면 방 목록의 미리보기와 열어 둔 방의 메시지도 바뀐다.
    onSuccess: (_report, { hideMessage }) => {
      if (hideMessage) void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
    },
    // 응답을 못 받아도 서버에서는 처리됐을 수 있어 성공 여부와 관계없이 맞춘다. 처리한 신고의 버튼이
    // 다시 눌리지 않게 목록 재조회까지 기다린다.
    onSettled: () => queryClient.invalidateQueries({ queryKey: chatKeys.allReports() }),
  });
}

export interface ChatBlockVariables {
  /** 차단(해제)할 상대 user id */
  userId: number;
  /** 지금 보고 있는 방. 상대의 `blocked`·메시지가 바뀌므로 다시 받는다. */
  roomId: number;
}

function useChatBlockMutation(
  mutationFn: (userId: number) => Promise<void>,
): UseMutationResult<void, ApiError, ChatBlockVariables> {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, ChatBlockVariables>({
    mutationFn: ({ userId }) => mutationFn(userId),
    // 차단하면 서버가 상대 메시지를 숨기므로 방·메시지·목록을 모두 다시 받는다. 결과를 화면에 바로
    // 반영해야(입력창 ↔ 안내 전환) 하므로 방 재조회는 기다린다.
    onSuccess: async (_result, { roomId }) => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(roomId), exact: true });
      await queryClient.invalidateQueries({ queryKey: chatKeys.room(roomId), exact: true });
    },
  });
}

export function useBlockChatUserMutation() {
  return useChatBlockMutation(blockChatUser);
}

export function useUnblockChatUserMutation() {
  return useChatBlockMutation(unblockChatUser);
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
