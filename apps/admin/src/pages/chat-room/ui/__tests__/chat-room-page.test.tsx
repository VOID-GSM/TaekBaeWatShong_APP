import { ApiError } from '@taekbae/api';
import type { AdminReport, ChatRoom } from '@taekbae/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { useEffect as ReactUseEffect } from 'react';
import { Alert } from 'react-native';

import type { UseChatRoomResult } from '../../model/use-chat-room';
import { ChatRoomPage } from '../chat-room-page';

const mockUseChatRoom = jest.fn<UseChatRoomResult, [number, number | undefined]>();

// 화면 포커스는 항상 켜진 것으로 본다.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<{ useEffect: typeof ReactUseEffect }>('react');
  return { useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]) };
});

jest.mock('../../model/use-chat-room', () => ({
  useChatRoom: (roomId: number, reportId?: number) => mockUseChatRoom(roomId, reportId),
}));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const room: ChatRoom = {
  id: 1,
  type: 'DRIVER',
  partner: { id: 7, name: '김민준', role: 'STUDENT', studentNumber: '20614' },
  lastMessage: '패딩이 안 보여요',
  lastMessageAt: '2026-07-06T15:31:00',
  unreadCount: 1,
  createdAt: '2026-07-06T15:30:00',
};

const report: AdminReport = {
  id: 3,
  reporterName: '김민준',
  studentNumber: '20614',
  alias: '겨울 패딩',
  invoiceNumber: '604122378890',
  lostEstimatedAt: '2026-07-06T15:30:00',
  progress: 'RECEIVED',
  chatRoomId: null,
  createdAt: '2026-07-06T16:00:00',
};

function result(overrides: Partial<UseChatRoomResult> = {}): UseChatRoomResult {
  return {
    room,
    report: undefined,
    messages: [],
    isPending: false,
    error: null,
    send: jest.fn().mockResolvedValue(undefined),
    isSending: false,
    edit: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    refetch: jest.fn(),
    ...overrides,
  };
}

describe('ChatRoomPage', () => {
  it('상대 정보와 대화를 보여 주고 roomId·reportId 로 훅을 부른다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        messages: [
          {
            id: 1,
            content: '패딩이 안 보여요',
            isMine: false,
            isRead: true,
            isEdited: false,
            isDeleted: false,
            createdAt: new Date(),
          },
          {
            id: 2,
            content: '확인해볼게요!',
            isMine: true,
            isRead: true,
            isEdited: false,
            isDeleted: false,
            createdAt: new Date(),
          },
        ],
      }),
    );

    await render(<ChatRoomPage roomId={1} reportId={3} onBack={jest.fn()} />);

    expect(mockUseChatRoom).toHaveBeenCalledWith(1, 3);
    expect(screen.getByText('김민준 · 20614')).toBeOnTheScreen();
    expect(screen.getByText('패딩이 안 보여요')).toBeOnTheScreen();
    expect(screen.getByText('확인해볼게요!')).toBeOnTheScreen();
    // 연결된 신고가 없으면 배너·부제를 숨긴다.
    expect(screen.queryByText(/분실 신고 · 예상 시각/)).toBeNull();
  });

  it('연결된 신고가 있으면 부제와 신고 배너를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(result({ report }));

    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

    expect(screen.getByText('겨울 패딩 · 6041 2237 8890')).toBeOnTheScreen();
    expect(screen.getByText('분실 신고 · 예상 시각 2026.07.06 15:30')).toBeOnTheScreen();
  });

  it('메시지를 보내면 앞뒤 공백을 뗀 내용으로 send 를 부르고 입력을 비운다', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    mockUseChatRoom.mockReturnValue(result({ send }));
    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);
    const input = screen.getByLabelText('메시지 입력');

    await fireEvent.changeText(input, '  회수 처리 부탁드려요  ');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(send).toHaveBeenCalledWith('회수 처리 부탁드려요');
    await waitFor(() => expect(input).toHaveDisplayValue(''));
  });

  it('공백만 입력하면 보내지 않는다', async () => {
    const send = jest.fn();
    mockUseChatRoom.mockReturnValue(result({ send }));
    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

    await fireEvent.changeText(screen.getByLabelText('메시지 입력'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(send).not.toHaveBeenCalled();
  });

  it('전송에 실패하면 입력을 남기고 실패 문구를 보여 준다', async () => {
    const send = jest.fn().mockRejectedValue(new ApiError('네트워크 오류'));
    mockUseChatRoom.mockReturnValue(result({ send }));
    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);
    const input = screen.getByLabelText('메시지 입력');

    await fireEvent.changeText(input, '안녕하세요');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(await screen.findByText('메시지를 보내지 못했어요. 네트워크 오류')).toBeOnTheScreen();
    expect(input).toHaveDisplayValue('안녕하세요');
  });

  it('내 말풍선을 길게 눌러 수정하면 고친 내용으로 edit 를 부르고, 상대 말풍선은 메뉴가 없다', async () => {
    const edit = jest.fn().mockResolvedValue(undefined);
    const base = {
      isRead: true,
      isEdited: false,
      isDeleted: false,
      createdAt: new Date(2026, 6, 6, 15, 30),
    };
    mockUseChatRoom.mockReturnValue(
      result({
        edit,
        messages: [
          { ...base, id: 1, content: '패딩이 안 보여요', isMine: false },
          { ...base, id: 2, content: '확인해볼게요', isMine: true },
        ],
      }),
    );
    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

    await fireEvent(screen.getByText('패딩이 안 보여요'), 'longPress');
    expect(screen.queryByRole('menuitem', { name: '수정' })).toBeNull();

    await fireEvent(screen.getByText('확인해볼게요'), 'longPress');
    await fireEvent.press(screen.getByRole('menuitem', { name: '수정' }));
    // iOS 에서는 메뉴가 완전히 닫힌 뒤 동작이 실행된다.
    const input = await screen.findByLabelText('수정할 메시지 입력');
    expect(input).toHaveDisplayValue('확인해볼게요');

    await fireEvent.changeText(input, '확인해볼게요!');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 수정 완료' }));

    expect(edit).toHaveBeenCalledWith(2, '확인해볼게요!');
    await waitFor(() => expect(screen.getByLabelText('메시지 입력')).toHaveDisplayValue(''));
  });

  describe('메시지 삭제', () => {
    const base = { isMine: true, isRead: true, isEdited: false, isDeleted: false };
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 6, 6, 15, 3) });
    });
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('보낸 지 5분 안 된 내 메시지는 확인 후 remove 를 부른다', async () => {
      // 확인 창에서 "삭제"를 누른 것으로 본다.
      const alert = jest
        .spyOn(Alert, 'alert')
        .mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
      const remove = jest.fn().mockResolvedValue(undefined);
      const recent = {
        ...base,
        id: 21,
        content: '잘못 보냈어요',
        createdAt: new Date(2026, 6, 6, 15, 0),
      };
      mockUseChatRoom.mockReturnValue(result({ remove, messages: [recent] }));
      await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

      await fireEvent(screen.getByText('잘못 보냈어요'), 'longPress');
      await fireEvent.press(screen.getByRole('menuitem', { name: '삭제' }));

      await waitFor(() =>
        expect(alert).toHaveBeenCalledWith(
          '메시지를 삭제할까요?',
          expect.any(String),
          expect.any(Array),
          expect.any(Object),
        ),
      );
      await waitFor(() => expect(remove).toHaveBeenCalledWith(21));
    });

    it('보낸 지 5분이 지난 메시지는 삭제 항목을 숨긴다', async () => {
      const old = {
        ...base,
        id: 22,
        content: '오래된 메시지',
        createdAt: new Date(2026, 6, 6, 14, 50),
      };
      mockUseChatRoom.mockReturnValue(result({ messages: [old] }));
      await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

      await fireEvent(screen.getByText('오래된 메시지'), 'longPress');

      expect(screen.getByRole('menuitem', { name: '수정' })).toBeOnTheScreen();
      expect(screen.queryByRole('menuitem', { name: '삭제' })).toBeNull();
    });

    it('삭제된 메시지는 안내 문구만 보여 주고 메뉴를 열 수 없다', async () => {
      const deleted = {
        ...base,
        id: 23,
        content: '지운 내용',
        isEdited: true,
        isDeleted: true,
        createdAt: new Date(2026, 6, 6, 15, 0),
      };
      mockUseChatRoom.mockReturnValue(result({ messages: [deleted] }));
      await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

      expect(screen.getByText('삭제된 메시지입니다')).toBeOnTheScreen();
      expect(screen.queryByText('지운 내용')).toBeNull();
      expect(screen.queryByText('(수정됨)')).toBeNull();
      await fireEvent(screen.getByText('삭제된 메시지입니다'), 'longPress');
      expect(screen.queryByRole('menu')).toBeNull();
    });

    it('삭제에 실패한 뒤 다시 성공하면 실패 문구를 지운다', async () => {
      jest
        .spyOn(Alert, 'alert')
        .mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
      const remove = jest
        .fn()
        .mockRejectedValueOnce(new ApiError('잠시 후 다시 시도해 주세요.'))
        .mockResolvedValueOnce(undefined);
      const recent = {
        ...base,
        id: 25,
        content: '다시 지울 메시지',
        createdAt: new Date(2026, 6, 6, 15, 0),
      };
      mockUseChatRoom.mockReturnValue(result({ remove, messages: [recent] }));
      await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

      await fireEvent(screen.getByText('다시 지울 메시지'), 'longPress');
      await fireEvent.press(screen.getByRole('menuitem', { name: '삭제' }));
      const failure = '메시지를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.';
      expect(await screen.findByText(failure)).toBeOnTheScreen();

      await fireEvent(screen.getByText('다시 지울 메시지'), 'longPress');
      await fireEvent.press(screen.getByRole('menuitem', { name: '삭제' }));

      await waitFor(() => expect(remove).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByText(failure)).toBeNull());
    });

    it('삭제에 실패하면 문구를 보여 준다', async () => {
      jest
        .spyOn(Alert, 'alert')
        .mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
      const remove = jest.fn().mockRejectedValue(new ApiError('삭제 가능 시간이 지났습니다.'));
      const recent = {
        ...base,
        id: 24,
        content: '지울 메시지',
        createdAt: new Date(2026, 6, 6, 15, 0),
      };
      mockUseChatRoom.mockReturnValue(result({ remove, messages: [recent] }));
      await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

      await fireEvent(screen.getByText('지울 메시지'), 'longPress');
      await fireEvent.press(screen.getByRole('menuitem', { name: '삭제' }));

      expect(
        await screen.findByText('메시지를 삭제하지 못했어요. 삭제 가능 시간이 지났습니다.'),
      ).toBeOnTheScreen();
    });
  });

  it('뒤로가기를 누르면 onBack 을 부른다', async () => {
    const onBack = jest.fn();
    mockUseChatRoom.mockReturnValue(result());
    await render(<ChatRoomPage roomId={1} onBack={onBack} />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('방을 불러오는 중에는 로딩 표시를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(result({ room: undefined, isPending: true }));

    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

    expect(screen.getByLabelText('대화 불러오는 중')).toBeOnTheScreen();
  });

  it('없는 채팅방이면 안내 문구를 보여 준다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({ room: undefined, error: new ApiError('해당 채팅방을 찾을 수 없습니다.', 404) }),
    );

    await render(<ChatRoomPage roomId={404} onBack={jest.fn()} />);

    expect(screen.getByText('채팅방을 찾을 수 없어요.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  it('불러오기에 실패하면 서버 메시지와 다시 시도 버튼을 보여 준다', async () => {
    const refetch = jest.fn();
    mockUseChatRoom.mockReturnValue(
      result({ room: undefined, error: new ApiError('서버 점검 중입니다.', 500), refetch }),
    );
    await render(<ChatRoomPage roomId={1} onBack={jest.fn()} />);

    expect(screen.getByText('서버 점검 중입니다.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
