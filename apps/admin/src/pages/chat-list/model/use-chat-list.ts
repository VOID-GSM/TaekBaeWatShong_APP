import { CHAT_POLL_INTERVAL, chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  type ChatRoomSummary,
  splitChatRooms,
  toChatRoomSummary,
  useChatRealtimeConnected,
} from '@/entities/chat';
import { useNow } from '@/shared/hooks';

export interface UseChatListResult {
  /** 안 읽은 메시지가 있는 방 — "채팅 요청" 섹션 */
  requested: ChatRoomSummary[];
  /** 나머지 방 — "진행 중" 섹션 */
  active: ChatRoomSummary[];
  /** 첫 로딩 중(데이터도 에러도 없음) */
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
}

/** 관리자 1:1 채팅 목록. 실시간 연결이 끊겨 있으면 화면이 열려 있는 동안 자주 폴링한다. */
export function useChatList(): UseChatListResult {
  const isRealtimeConnected = useChatRealtimeConnected();
  const { data, isPending, error, refetch, dataUpdatedAt } = useQuery({
    ...chatQueries.rooms(),
    refetchInterval: isRealtimeConnected ? CHAT_POLL_INTERVAL.connected : CHAT_POLL_INTERVAL.rooms,
  });

  // 상대 시각(`12분 전`)은 1분마다, 그리고 데이터를 다시 받을 때 갱신한다. 실시간 연결 중에는 재조회가 드물어
  // 데이터 시각만 쓰면 표시가 멈춘다.
  const tick = useNow(60_000, (data?.rooms.length ?? 0) > 0).getTime();
  const sections = useMemo(() => {
    const now = new Date(Math.max(tick, dataUpdatedAt));
    const { requested, active } = splitChatRooms(data?.rooms ?? []);
    return {
      requested: requested.map((room) => toChatRoomSummary(room, now)),
      active: active.map((room) => toChatRoomSummary(room, now)),
    };
  }, [data, dataUpdatedAt, tick]);

  return {
    ...sections,
    // 백그라운드 재조회가 실패해도 기존 목록은 보여 준다 — 데이터가 있으면 에러로 보지 않는다.
    isPending: isPending && !error,
    error: data === undefined ? error : null,
    refetch,
  };
}
