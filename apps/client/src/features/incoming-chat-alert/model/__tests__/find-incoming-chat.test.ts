import type { ChatRoom } from '@taekbae/types';

import { findIncomingChat, toChatRoomSnapshot } from '../find-incoming-chat';

const room = (id: number, unreadCount: number, lastMessageAt: string): ChatRoom => ({
  id,
  type: 'DRIVER',
  partner: {
    id: id + 100,
    name: `상대${id}`,
    role: 'STUDENT',
    studentNumber: null,
    withdrawn: false,
    blocked: false,
  },
  lastMessage: `m${id}`,
  lastMessageAt,
  unreadCount,
  createdAt: '2026-07-06T15:00:00',
});

describe('findIncomingChat', () => {
  const before = [room(1, 0, '2026-07-06T15:00:00'), room(2, 1, '2026-07-06T15:01:00')];

  it('첫 조회는 이미 쌓인 메시지라 알리지 않는다', () => {
    expect(findIncomingChat(null, before, null)).toBeNull();
  });

  it('안 읽은 개수가 늘어난 방 중 가장 최근 메시지가 온 방을 고른다', () => {
    const after = [room(1, 1, '2026-07-06T15:05:00'), room(2, 2, '2026-07-06T15:03:00')];
    expect(findIncomingChat(toChatRoomSnapshot(before), after, null)?.id).toBe(1);
  });

  it('새로 생긴 방도 알리고, 개수가 그대로거나 줄면 알리지 않는다', () => {
    const snapshot = toChatRoomSnapshot(before);
    expect(
      findIncomingChat(snapshot, [...before, room(3, 1, '2026-07-06T15:06:00')], null)?.id,
    ).toBe(3);
    expect(
      findIncomingChat(
        snapshot,
        [room(1, 0, '2026-07-06T15:00:00'), room(2, 0, '2026-07-06T15:01:00')],
        null,
      ),
    ).toBeNull();
  });

  it('지금 보고 있는 방은 알리지 않는다', () => {
    const after = [room(1, 1, '2026-07-06T15:05:00'), room(2, 1, '2026-07-06T15:01:00')];
    expect(findIncomingChat(toChatRoomSnapshot(before), after, 1)).toBeNull();
  });
});
