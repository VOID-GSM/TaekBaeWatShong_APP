import { type ApiError, CHAT_POLL_INTERVAL, chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { type ChatRoomSummary, toChatRoomSummary, useChatRealtimeConnected } from '@/entities/chat';
import { useAuthStore } from '@/features/auth';
import { isAvailableStaff, useStartStaffChat } from '@/features/contact-staff';
import { useNow } from '@/shared/hooks';

export { NO_STAFF_MESSAGE } from '@/features/contact-staff';

export interface UseChatListResult {
  rooms: ChatRoomSummary[];
  /** 학생생활안전부 관리자와의 방이 이미 있는지. 없으면 "문의하기"를 보여 준다. */
  hasStaffRoom: boolean;
  /** 학생만 챗봇 상담을 쓸 수 있다(서버 STUDENT 전용). 학생에게는 학생생활안전부 문의 대신 챗봇을 먼저 안내한다. */
  canUseChatbot: boolean;
  /** 첫 로딩 중(데이터도 에러도 없음) */
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
  /** 학생생활안전부와의 방을 열거나 만들고 roomId 를 돌려준다. 실패하면 `ApiError` 를 던진다. */
  startStaffChat: () => Promise<number>;
  isStarting: boolean;
  startError: ApiError | null;
}

/** 학생·선생님 채팅 목록. 실시간 연결이 끊겨 있으면 화면이 열려 있는 동안 자주 폴링한다. */
export function useChatList(): UseChatListResult {
  const isRealtimeConnected = useChatRealtimeConnected();
  const { data, isPending, error, refetch, dataUpdatedAt } = useQuery({
    ...chatQueries.rooms(),
    refetchInterval: isRealtimeConnected ? CHAT_POLL_INTERVAL.connected : CHAT_POLL_INTERVAL.rooms,
  });

  // 상대 시각(`12분 전`)은 1분마다, 그리고 데이터를 다시 받을 때 갱신한다. 실시간 연결 중에는 재조회가 드물어
  // 데이터 시각만 쓰면 표시가 멈춘다.
  const tick = useNow(60_000, (data?.rooms.length ?? 0) > 0).getTime();
  const rooms = useMemo(() => {
    const now = new Date(Math.max(tick, dataUpdatedAt));
    return (data?.rooms ?? []).map((room) => toChatRoomSummary(room, now));
  }, [data, dataUpdatedAt, tick]);
  // 문의하기와 같은 기준(학생생활안전부, 탈퇴 안 함)으로 찾는다 — 택배기사와의 방을 문의 방으로 보지 않는다(#44).
  const staffRoomId = data?.rooms.find((room) => isAvailableStaff(room.partner))?.id;

  const { startStaffChat, isStarting, error: startError } = useStartStaffChat({ staffRoomId });
  const canUseChatbot = useAuthStore((state) => state.user?.role === 'STUDENT');

  return {
    rooms,
    hasStaffRoom: staffRoomId !== undefined,
    canUseChatbot,
    // 백그라운드 재조회가 실패해도 기존 목록은 보여 준다 — 데이터가 있으면 에러로 보지 않는다.
    isPending: isPending && !error,
    error: data === undefined ? error : null,
    refetch,
    startStaffChat,
    isStarting,
    startError,
  };
}
