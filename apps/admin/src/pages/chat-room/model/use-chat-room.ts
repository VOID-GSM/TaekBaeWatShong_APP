import {
  ApiError,
  CHAT_POLL_INTERVAL,
  chatQueries,
  reportQueries,
  useDeleteChatMessageMutation,
  useEditChatMessageMutation,
  useMarkChatRoomReadMutation,
  useSendChatMessageMutation,
} from '@taekbae/api';
import type { ChatRoom } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { type ChatBubbleMessage, toChatMessages } from '@/entities/chat';
import type { LostReport } from '@/entities/lost-report';

const INVALID_ROOM_ERROR = new ApiError('채팅방을 찾을 수 없어요.', 404);

/** 접근할 수 없거나 없는 방(403·404)은 다시 받아도 같으므로 폴링을 멈춘다. */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 403 || error.status === 404);
}

/**
 * 채팅방에 연결할 분실 신고를 고른다. 찾지 못하면 배너를 숨긴다.
 * 1. `reportId` 가 있으면 그 신고(신고 목록에서 채팅을 시작한 경우)
 * 2. 채팅방이 `chatRoomId` 로 연결된 신고. 같은 학생의 신고 여러 건이 한 방을 쓸 수 있으므로
 *    처리 완료가 아닌 신고가 한 건이면 그 신고, 연결된 신고가 한 건뿐이면 그 신고, 그 밖에는 고르지 않는다.
 * 학번으로 추측하지 않는다 — 신고와 무관한 문의 방에 엉뚱한 신고가 붙는다.
 */
export function findChatReport(
  reports: readonly LostReport[],
  room: Pick<ChatRoom, 'id'> | undefined,
  reportId?: number,
): LostReport | undefined {
  if (reportId !== undefined) {
    const byId = reports.find((report) => report.id === reportId);
    if (byId) return byId;
  }
  if (!room) return undefined;
  const linked = reports.filter((report) => report.chatRoomId === room.id);
  const active = linked.filter((report) => report.progress !== 'DONE');
  if (active.length === 1) return active[0];
  return linked.length === 1 ? linked[0] : undefined;
}

export interface UseChatRoomResult {
  room: ChatRoom | undefined;
  /** 배너에 보일 분실 신고. 찾지 못하면 배너를 숨긴다. */
  report: LostReport | undefined;
  /** 오래된 것 → 최신 */
  messages: ChatBubbleMessage[];
  /** 첫 로딩 중(데이터도 에러도 없음) */
  isPending: boolean;
  /** 방·메시지를 불러오지 못한 에러. 신고 목록 에러는 배너만 숨기므로 포함하지 않는다. */
  error: Error | null;
  /** 실패하면 `ApiError` 를 던진다 — 화면이 입력을 유지하고 문구를 보여 준다. */
  send: (content: string) => Promise<void>;
  isSending: boolean;
  /** 내 메시지를 고친다. 실패하면 `ApiError` 를 던진다. */
  edit: (messageId: number, content: string) => Promise<void>;
  /** 내 메시지를 지운다. 실패하면 `ApiError` 를 던진다. */
  remove: (messageId: number) => Promise<void>;
  /** 에러 화면의 "다시 시도" */
  refetch: () => void;
}

/**
 * 관리자 채팅방. 메시지는 폴링하고, 진입·새 메시지 수신 시 읽음 처리한다.
 * `isFocused` 가 false(다른 탭으로 감)면 폴링과 읽음 처리를 멈춘다 — 보지 않은 메시지가 읽음이 되지 않게.
 */
export function useChatRoom(
  roomId: number,
  reportId?: number,
  isFocused = true,
): UseChatRoomResult {
  // 잘못된 roomId(라우트가 0 으로 넘김)는 요청하지 않는다.
  const isValidRoom = Number.isInteger(roomId) && roomId > 0;
  const roomQuery = useQuery({
    ...chatQueries.room(roomId),
    enabled: isValidRoom,
    refetchInterval: (query) =>
      !isFocused || isNotFound(query.state.error) ? false : CHAT_POLL_INTERVAL.rooms,
  });
  const messagesQuery = useQuery({
    ...chatQueries.messages(roomId),
    enabled: isValidRoom,
    refetchInterval: (query) =>
      !isFocused || isNotFound(query.state.error) ? false : CHAT_POLL_INTERVAL.messages,
    select: (data) => toChatMessages(data.messages),
  });
  const reportsQuery = useQuery(reportQueries.adminList());

  const room = roomQuery.data;
  const report = useMemo(
    () => findChatReport(reportsQuery.data ?? [], room, reportId),
    [reportsQuery.data, room, reportId],
  );

  // 상대가 보낸 가장 최근 메시지가 바뀔 때(진입 포함)마다 한 번씩 읽음 처리한다.
  const { mutate: markRead } = useMarkChatRoomReadMutation();
  const messages = messagesQuery.data;
  const latestIncomingId = useMemo(
    () => messages?.findLast((message) => !message.isMine)?.id,
    [messages],
  );
  const markedIdRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!isFocused) return;
    if (latestIncomingId === undefined || markedIdRef.current === latestIncomingId) return;
    markedIdRef.current = latestIncomingId;
    markRead(roomId);
  }, [isFocused, latestIncomingId, roomId, markRead]);

  const { mutateAsync: sendMessage, isPending: isSending } = useSendChatMessageMutation();
  const send = useCallback(
    async (content: string) => {
      await sendMessage({ roomId, content });
    },
    [roomId, sendMessage],
  );

  const { mutateAsync: editMessage } = useEditChatMessageMutation();
  const edit = useCallback(
    async (messageId: number, content: string) => {
      await editMessage({ roomId, messageId, content });
    },
    [roomId, editMessage],
  );

  const { mutateAsync: deleteMessage } = useDeleteChatMessageMutation();
  const remove = useCallback(
    async (messageId: number) => {
      await deleteMessage({ roomId, messageId });
    },
    [roomId, deleteMessage],
  );

  const { refetch: refetchRoom } = roomQuery;
  const { refetch: refetchMessages } = messagesQuery;
  const refetch = useCallback(() => {
    void refetchRoom();
    void refetchMessages();
  }, [refetchRoom, refetchMessages]);

  const hasData = room !== undefined && messages !== undefined;
  const error = !isValidRoom
    ? INVALID_ROOM_ERROR
    : hasData
      ? null
      : (roomQuery.error ?? messagesQuery.error);

  return {
    room,
    report,
    messages: messages ?? [],
    isPending: !hasData && error === null,
    error,
    send,
    isSending,
    edit,
    remove,
    refetch,
  };
}
