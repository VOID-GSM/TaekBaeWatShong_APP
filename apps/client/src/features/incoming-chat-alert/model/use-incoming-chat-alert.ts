import type { ChatRoom } from '@taekbae/types';
import { useCallback, useEffect, useState } from 'react';

import { toChatRoomSummary, useActiveChatRoomStore } from '@/entities/chat';

import { type ChatRoomSnapshot, findIncomingChat, toChatRoomSnapshot } from './find-incoming-chat';

/** 배너가 떠 있는 시간(ms) */
export const INCOMING_CHAT_BANNER_DURATION = 4_000;

export interface IncomingChat {
  roomId: number;
  /** 보낸 사람 이름 */
  title: string;
  /** 마지막 메시지 미리보기 */
  message: string;
  /** 같은 방에 메시지가 연달아 와도 배너를 새로 띄우도록 알릴 때마다 바뀌는 값 */
  key: number;
}

export interface UseIncomingChatAlertOptions {
  /** true 면 알리지 않는다(채팅 목록처럼 새 메시지가 이미 보이는 화면). 비교 기준은 계속 갱신한다. */
  suppressed?: boolean;
}

export interface UseIncomingChatAlertResult {
  alert: IncomingChat | null;
  dismiss: () => void;
}

/**
 * 채팅 목록 폴링 결과를 직전 결과와 비교해, 새 메시지가 온 방을 상단 배너로 알린다.
 * 지금 보고 있는 채팅방의 메시지는 알리지 않는다.
 */
export function useIncomingChatAlert(
  rooms: readonly ChatRoom[] | undefined,
  { suppressed = false }: UseIncomingChatAlertOptions = {},
): UseIncomingChatAlertResult {
  const activeRoomId = useActiveChatRoomStore((state) => state.roomId);
  const [alert, setAlert] = useState<IncomingChat | null>(null);
  const [seenRooms, setSeenRooms] = useState<readonly ChatRoom[] | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<ChatRoomSnapshot | null>(null);

  // 새 목록을 받으면 렌더 중에 비교한다(effect 로 하면 이전 배너가 한 프레임 더 보인다).
  if (rooms !== undefined && rooms !== seenRooms) {
    setSeenRooms(rooms);
    setSnapshot(toChatRoomSnapshot(rooms));
    const incoming = suppressed ? null : findIncomingChat(snapshot, rooms, activeRoomId);
    if (incoming) {
      const summary = toChatRoomSummary(incoming);
      setAlert({
        roomId: incoming.id,
        title: summary.partnerName,
        message: summary.lastMessage || '새 메시지가 왔어요',
        key: (alert?.key ?? 0) + 1,
      });
    }
  }

  // 보고 있는 방의 배너는 바로 닫는다(배너가 뜬 뒤 그 방에 들어간 경우).
  if (alert && alert.roomId === activeRoomId) setAlert(null);

  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), INCOMING_CHAT_BANNER_DURATION);
    return () => clearTimeout(timer);
  }, [alert]);

  const dismiss = useCallback(() => setAlert(null), []);
  return { alert, dismiss };
}
