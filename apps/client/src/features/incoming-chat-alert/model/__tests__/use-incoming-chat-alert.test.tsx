import type { ChatRoom } from '@taekbae/types';
import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useActiveChatRoomStore } from '@/entities/chat';

import { INCOMING_CHAT_BANNER_DURATION, useIncomingChatAlert } from '../use-incoming-chat-alert';

const room = (id: number, unreadCount: number, lastMessage = '안녕하세요'): ChatRoom => ({
  id,
  type: 'DRIVER',
  partner: {
    id: 2,
    name: '택배 관리자',
    role: 'ADMIN',
    studentNumber: null,
    withdrawn: false,
    blocked: false,
  },
  lastMessage,
  lastMessageAt: '2026-07-06T15:00:00',
  unreadCount,
  createdAt: '2026-07-06T15:00:00',
});

beforeEach(() => {
  jest.useFakeTimers();
  useActiveChatRoomStore.setState({ roomId: null });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useIncomingChatAlert', () => {
  it('새 메시지가 오면 보낸 사람·미리보기로 알리고 잠시 뒤 닫는다', async () => {
    const { result, rerender } = await renderHook(
      ({ rooms }: { rooms: ChatRoom[] }) => useIncomingChatAlert(rooms),
      { initialProps: { rooms: [room(7, 0)] } },
    );
    expect(result.current.alert).toBeNull();

    await rerender({ rooms: [room(7, 1, '택배 도착했어요')] });
    // 관리자는 학생생활안전부로 보여 준다.
    expect(result.current.alert).toMatchObject({
      roomId: 7,
      title: '학생생활안전부',
      message: '택배 도착했어요',
    });

    await act(async () => {
      jest.advanceTimersByTime(INCOMING_CHAT_BANNER_DURATION);
    });
    expect(result.current.alert).toBeNull();
  });

  it('보고 있는 방이거나 suppressed 면 알리지 않는다', async () => {
    useActiveChatRoomStore.setState({ roomId: 7 });
    const { result, rerender } = await renderHook(
      ({ rooms, suppressed }: { rooms: ChatRoom[]; suppressed: boolean }) =>
        useIncomingChatAlert(rooms, { suppressed }),
      { initialProps: { rooms: [room(7, 0), room(8, 0)], suppressed: false } },
    );

    await rerender({ rooms: [room(7, 1), room(8, 0)], suppressed: false });
    expect(result.current.alert).toBeNull();

    await rerender({ rooms: [room(7, 1), room(8, 1)], suppressed: true });
    expect(result.current.alert).toBeNull();
  });

  it('스크린 리더가 켜져 있으면 자동으로 닫지 않는다', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const { result, rerender } = await renderHook(
      ({ rooms }: { rooms: ChatRoom[] }) => useIncomingChatAlert(rooms),
      { initialProps: { rooms: [room(7, 0)] } },
    );

    await rerender({ rooms: [room(7, 1)] });
    await act(async () => {
      jest.advanceTimersByTime(INCOMING_CHAT_BANNER_DURATION * 2);
    });
    expect(result.current.alert).toMatchObject({ roomId: 7 });

    await act(async () => result.current.dismiss());
    expect(result.current.alert).toBeNull();
  });
});
