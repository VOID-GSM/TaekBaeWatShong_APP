import { ApiError } from '@taekbae/api';
import type { ChatRoom } from '@taekbae/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { useEffect as ReactUseEffect } from 'react';
import { Platform } from 'react-native';

import type { UseChatRoomResult } from '../../model/use-chat-room';
import { ChatRoomPage } from '../chat-room-page';

const mockUseChatRoom = jest.fn<UseChatRoomResult, [number]>();

// 화면 포커스는 항상 켜진 것으로 본다.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<{ useEffect: typeof ReactUseEffect }>('react');
  return { useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]) };
});

jest.mock('../../model/use-chat-room', () => ({
  useChatRoom: (roomId: number) => mockUseChatRoom(roomId),
}));

// 신고·차단 mutation 은 요청만 흉내 낸다(요청·캐시는 chat-api 테스트에서 검증).
const mockReport = jest.fn();
const mockBlock = jest.fn().mockResolvedValue(undefined);
const mockUnblock = jest.fn().mockResolvedValue(undefined);
jest.mock('@taekbae/api', () => ({
  ...jest.requireActual<object>('@taekbae/api'),
  useReportChatMessageMutation: () => ({ mutate: mockReport, isPending: false }),
  useBlockChatUserMutation: () => ({ mutateAsync: mockBlock, isPending: false }),
  useUnblockChatUserMutation: () => ({ mutateAsync: mockUnblock, isPending: false }),
}));

const mockConfirm = jest.fn().mockResolvedValue(true);
jest.mock('@/shared/lib', () => ({
  ...jest.requireActual<object>('@/shared/lib'),
  confirmAsync: (...args: unknown[]) => mockConfirm(...args),
}));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const staffRoom: ChatRoom = {
  id: 7,
  type: 'DRIVER',
  partner: {
    id: 2,
    name: '택배 관리자',
    role: 'ADMIN',
    studentNumber: null,
    withdrawn: false,
    blocked: false,
  },
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-07-06T15:00:00',
};

function result(overrides: Partial<UseChatRoomResult> = {}): UseChatRoomResult {
  return {
    room: staffRoom,
    sections: [],
    isPending: false,
    error: null,
    send: jest.fn().mockResolvedValue(undefined),
    isSending: false,
    refetch: jest.fn(),
    ...overrides,
  };
}

const onBack = jest.fn();

afterEach(() => jest.restoreAllMocks());

beforeEach(() => {
  onBack.mockClear();
  mockReport.mockClear();
  mockBlock.mockClear();
  mockUnblock.mockClear();
  mockConfirm.mockClear();
});

const studentRoom: ChatRoom = {
  ...staffRoom,
  type: 'CLIENT',
  partner: {
    id: 9,
    name: '김민준',
    role: 'STUDENT',
    studentNumber: '20614',
    withdrawn: false,
    blocked: false,
  },
};

/**
 * 시트 항목을 누른다. iOS 는 시트(Modal)가 사라진 뒤(onDismiss) 동작을 부르는데 테스트 렌더러는
 * onDismiss 를 부르지 않으므로, 시트 항목을 누르는 테스트는 바로 부르는 Android 로 돌린다.
 */
async function pressSheetItem(name: string) {
  jest.replaceProperty(Platform, 'OS', 'android');
  await fireEvent.press(screen.getByRole('menuitem', { name }));
}

const incomingSection = {
  date: '2026년 7월 6일',
  messages: [
    {
      id: 11,
      content: '나쁜 말',
      isMine: false,
      isRead: true,
      createdAt: new Date(2026, 6, 6, 15, 12),
    },
  ],
};

describe('ChatRoomPage', () => {
  it('선생님과의 방은 이름과 역할을 보여 주고, 뒤로가기를 누르면 onBack 을 부른다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        room: {
          ...staffRoom,
          type: 'CLIENT',
          partner: {
            id: 5,
            name: '이선생',
            role: 'TEACHER',
            studentNumber: null,
            withdrawn: false,
            blocked: false,
          },
        },
      }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(mockUseChatRoom).toHaveBeenCalledWith(7);
    expect(screen.getByText('이선생 · 선생님')).toBeOnTheScreen();
    expect(screen.getByText('아직 주고받은 메시지가 없어요')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('관리자와의 방은 학생생활안전부로 보여 주고 날짜별 대화를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        sections: [
          {
            date: '2026년 7월 6일',
            messages: [
              {
                id: 1,
                content: '패딩이 안 보여요',
                isMine: true,
                isRead: false,
                createdAt: new Date(2026, 6, 6, 15, 12),
              },
              {
                id: 2,
                content: 'D구역으로 옮겨두었습니다',
                isMine: false,
                isRead: true,
                createdAt: new Date(2026, 6, 6, 15, 30),
              },
              {
                id: 3,
                content: '확인 부탁드려요',
                isMine: false,
                isRead: true,
                createdAt: new Date(2026, 6, 6, 15, 30),
              },
            ],
          },
        ],
      }),
    );

    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByRole('header', { name: '학생생활안전부' })).toBeOnTheScreen();
    // 상대 이름은 헤더와 묶음의 첫 말풍선 위에 한 번씩만 보인다.
    expect(screen.getAllByText('학생생활안전부')).toHaveLength(2);
    // 접속 상태 API 가 없어 온라인 표시는 그리지 않는다.
    expect(screen.queryByText('● 온라인')).toBeNull();
    expect(screen.getByText('2026년 7월 6일')).toBeOnTheScreen();
    expect(screen.getByText('패딩이 안 보여요')).toBeOnTheScreen();
    expect(screen.getByText('D구역으로 옮겨두었습니다')).toBeOnTheScreen();
    // 같은 분에 보낸 연속 메시지는 마지막 말풍선에만 시간을 보인다.
    expect(screen.getByText('오후 3:12')).toBeOnTheScreen();
    expect(screen.getAllByText('오후 3:30')).toHaveLength(1);
    // 상대가 읽지 않은 내 메시지에는 1 을 붙인다.
    expect(
      screen.getByLabelText('내 메시지, 패딩이 안 보여요, 오후 3:12, 안 읽음'),
    ).toBeOnTheScreen();
  });

  it('대화가 없으면 안내 문구를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(result());

    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByText('궁금한 점을 남겨 주세요')).toBeOnTheScreen();
    expect(screen.getByLabelText('메시지 입력')).toBeEnabled();
  });

  it('메시지를 보내면 앞뒤 공백을 뗀 내용으로 send 를 부르고 입력을 비운다', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    mockUseChatRoom.mockReturnValue(result({ send }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);
    const input = screen.getByLabelText('메시지 입력');

    await fireEvent.changeText(input, '  감사합니다!  ');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(send).toHaveBeenCalledWith('감사합니다!');
    await waitFor(() => expect(input).toHaveDisplayValue(''));
  });

  it('전송에 실패하면 입력을 남기고 실패 문구를 보여 준다', async () => {
    const send = jest.fn().mockRejectedValue(new ApiError('네트워크 오류'));
    mockUseChatRoom.mockReturnValue(result({ send }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);
    const input = screen.getByLabelText('메시지 입력');

    await fireEvent.changeText(input, '안녕하세요');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(await screen.findByText('메시지를 보내지 못했어요. 네트워크 오류')).toBeOnTheScreen();
    expect(input).toHaveDisplayValue('안녕하세요');
  });

  it('불러오는 중에는 로딩 표시를 보여 주고 입력을 막는다', async () => {
    mockUseChatRoom.mockReturnValue(result({ isPending: true, room: undefined }));

    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByLabelText('대화 불러오는 중')).toBeOnTheScreen();
    expect(screen.getByLabelText('메시지 입력')).toBeDisabled();
  });

  it('불러오기에 실패하면 서버 메시지와 다시 시도 버튼을 보여 준다', async () => {
    const refetch = jest.fn();
    mockUseChatRoom.mockReturnValue(
      result({ error: new ApiError('서버 점검 중입니다.', 500), refetch }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByText('서버 점검 중입니다.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('탈퇴한 상대와의 방은 서버 이름만 보여 주고 입력창 대신 안내를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        room: {
          ...staffRoom,
          type: 'CLIENT',
          partner: {
            id: 9,
            name: '탈퇴한 사용자',
            role: 'STUDENT',
            studentNumber: '20614',
            withdrawn: true,
            blocked: false,
          },
        },
        sections: [
          {
            date: '2026년 7월 6일',
            messages: [
              {
                id: 1,
                content: '지난 대화',
                isMine: false,
                isRead: true,
                createdAt: new Date(2026, 6, 6, 15, 12),
              },
            ],
          },
        ],
      }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByRole('header', { name: '탈퇴한 사용자' })).toBeOnTheScreen();
    // 지난 대화는 읽을 수 있다.
    expect(screen.getByText('지난 대화')).toBeOnTheScreen();
    expect(screen.getByText('탈퇴한 사용자와는 채팅할 수 없어요')).toBeOnTheScreen();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();
    expect(screen.queryByRole('button', { name: '메시지 보내기' })).toBeNull();
  });

  it('탈퇴한 관리자와의 방은 학생생활안전부로 바꾸지 않는다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        room: {
          ...staffRoom,
          partner: { ...staffRoom.partner, name: '탈퇴한 사용자', withdrawn: true, blocked: false },
        },
      }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(screen.getByRole('header', { name: '탈퇴한 사용자' })).toBeOnTheScreen();
    expect(screen.queryByText('학생생활안전부')).toBeNull();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();
  });

  it('상대 메시지를 길게 눌러 사유를 고르면 신고하고 접수 문구를 보여 준다', async () => {
    mockReport.mockImplementation((_vars, options: { onSuccess: () => void }) =>
      options.onSuccess(),
    );
    mockUseChatRoom.mockReturnValue(result({ room: studentRoom, sections: [incomingSection] }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    await fireEvent(screen.getByText('나쁜 말'), 'longPress');
    await pressSheetItem('욕설·비방·괴롭힘');

    expect(mockReport).toHaveBeenCalledWith({ messageId: 11, reason: 'ABUSE' }, expect.anything());
    expect(
      await screen.findByText('신고가 접수됐어요. 운영자가 확인한 뒤 조치할게요.'),
    ).toBeOnTheScreen();
  });

  it('학생과의 방은 메뉴에서 확인 후 상대를 차단한다', async () => {
    mockUseChatRoom.mockReturnValue(result({ room: studentRoom }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    await fireEvent.press(screen.getByRole('button', { name: '채팅방 메뉴' }));
    await pressSheetItem('차단하기');

    await waitFor(() => expect(mockBlock).toHaveBeenCalledWith({ userId: 9, roomId: 7 }));
    expect(mockConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: '이 사용자를 차단할까요?', destructive: true }),
    );
  });

  it('차단을 확인하지 않으면 요청하지 않는다', async () => {
    mockConfirm.mockResolvedValueOnce(false);
    mockUseChatRoom.mockReturnValue(result({ room: studentRoom }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    await fireEvent.press(screen.getByRole('button', { name: '채팅방 메뉴' }));
    await pressSheetItem('차단하기');

    await waitFor(() => expect(mockConfirm).toHaveBeenCalled());
    expect(mockBlock).not.toHaveBeenCalled();
  });

  it('차단한 상대와의 방은 입력창 대신 안내를 보여 주고, 메뉴에서 차단을 해제한다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({ room: { ...studentRoom, partner: { ...studentRoom.partner, blocked: true } } }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    expect(
      screen.getByText('차단한 사용자예요. 오른쪽 위 메뉴에서 차단을 해제할 수 있어요'),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: '채팅방 메뉴' }));
    await pressSheetItem('차단 해제');

    await waitFor(() => expect(mockUnblock).toHaveBeenCalledWith({ userId: 9, roomId: 7 }));
  });

  it('차단에 실패하면 실패 문구를 보여 준다', async () => {
    mockBlock.mockRejectedValueOnce(new ApiError('네트워크 오류'));
    mockUseChatRoom.mockReturnValue(result({ room: studentRoom }));
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    await fireEvent.press(screen.getByRole('button', { name: '채팅방 메뉴' }));
    await pressSheetItem('차단하기');

    expect(await screen.findByText('차단하지 못했어요. 네트워크 오류')).toBeOnTheScreen();
  });

  it('학생생활안전부·탈퇴한 상대와의 방에는 차단 메뉴가 없다', async () => {
    mockUseChatRoom.mockReturnValue(result());
    const { rerender } = await render(<ChatRoomPage roomId={7} onBack={onBack} />);
    expect(screen.queryByRole('button', { name: '채팅방 메뉴' })).toBeNull();

    mockUseChatRoom.mockReturnValue(
      result({ room: { ...studentRoom, partner: { ...studentRoom.partner, withdrawn: true } } }),
    );
    await rerender(<ChatRoomPage roomId={7} onBack={onBack} />);
    expect(screen.queryByRole('button', { name: '채팅방 메뉴' })).toBeNull();
  });
});
