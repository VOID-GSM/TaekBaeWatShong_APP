import { isChatRealtimeConnected, subscribeChatRealtimeStatus } from '@taekbae/api';
import { useSyncExternalStore } from 'react';

/**
 * 채팅 실시간 연결(STOMP)이 살아 있는지. 연결돼 있으면 이벤트로 받으므로 채팅 쿼리의 폴링을 끄고,
 * 끊겨 있으면 폴링으로 받는다.
 */
export function useChatRealtimeConnected(): boolean {
  return useSyncExternalStore(subscribeChatRealtimeStatus, isChatRealtimeConnected, () => false);
}
