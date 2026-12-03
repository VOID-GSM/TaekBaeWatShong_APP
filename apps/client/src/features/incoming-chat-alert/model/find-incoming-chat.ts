import type { ChatRoom } from '@taekbae/types';

/** 직전에 본 방 상태. 안 읽은 개수가 늘었는지 비교하는 데만 쓴다. */
export type ChatRoomSnapshot = ReadonlyMap<number, number>;

export function toChatRoomSnapshot(rooms: readonly ChatRoom[]): ChatRoomSnapshot {
  return new Map(rooms.map((room) => [room.id, room.unreadCount]));
}

/**
 * 직전 목록과 비교해 새 메시지가 온 방을 찾는다. 여러 방이면 가장 최근에 메시지가 온 방.
 * - 직전 목록이 없으면(첫 조회) 이미 쌓여 있던 메시지라 알리지 않는다.
 * - 안 읽은 개수가 늘어난 방만 본다(새로 생긴 방은 0 → n).
 * - 지금 보고 있는 방은 제외한다.
 */
export function findIncomingChat(
  previous: ChatRoomSnapshot | null,
  rooms: readonly ChatRoom[],
  activeRoomId: number | null,
): ChatRoom | null {
  if (previous === null) return null;
  let latest: ChatRoom | null = null;
  for (const room of rooms) {
    if (room.id === activeRoomId) continue;
    if (room.unreadCount <= (previous.get(room.id) ?? 0)) continue;
    // 서버 LocalDateTime 은 같은 형식이라 문자열 비교로 순서를 정할 수 있다.
    if (!latest || (room.lastMessageAt ?? '') > (latest.lastMessageAt ?? '')) latest = room;
  }
  return latest;
}
