import { ApiError } from '@taekbae/api';
import type { ChatRoom } from '@taekbae/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { useEffect as ReactUseEffect } from 'react';
import { Alert } from 'react-native';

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

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const staffRoom: ChatRoom = {
  id: 7,
  type: 'DRIVER',
  partner: { id: 2, name: '택배 관리자', role: 'ADMIN', studentNumber: null },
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
    edit: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    refetch: jest.fn(),
    ...overrides,
  };
}

const onBack = jest.fn();

beforeEach(() => onBack.mockClear());

describe('ChatRoomPage', () => {
  it('선생님과의 방은 이름과 역할을 보여 주고, 뒤로가기를 누르면 onBack 을 부른다', async () => {
    mockUseChatRoom.mockReturnValue(
      result({
        room: {
          ...staffRoom,
          type: 'CLIENT',
          partner: { id: 5, name: '이선생', role: 'TEACHER', studentNumber: null },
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
                isEdited: false,
                isDeleted: false,
                createdAt: new Date(2026, 6, 6, 15, 12),
              },
              {
                id: 2,
                content: 'D구역으로 옮겨두었습니다',
                isMine: false,
                isRead: true,
                isEdited: false,
                isDeleted: false,
                createdAt: new Date(2026, 6, 6, 15, 30),
              },
              {
                id: 3,
                content: '확인 부탁드려요',
                isMine: false,
                isRead: true,
                isEdited: false,
                isDeleted: false,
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

  it('내 말풍선을 길게 눌러 수정하면 기존 내용을 채우고, 고친 내용으로 edit 를 부른다', async () => {
    const edit = jest.fn().mockResolvedValue(undefined);
    const send = jest.fn().mockResolvedValue(undefined);
    const mine = {
      id: 11,
      content: '패딩이 안 보여요',
      isMine: true,
      isRead: true,
      isEdited: false,
      isDeleted: false,
      createdAt: new Date(2026, 6, 6, 15, 12),
    };
    mockUseChatRoom.mockReturnValue(
      result({ edit, send, sections: [{ date: '2026년 7월 6일', messages: [mine] }] }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);
    await fireEvent.changeText(screen.getByLabelText('메시지 입력'), '쓰던 글');

    await fireEvent(screen.getByText('패딩이 안 보여요'), 'longPress');
    await fireEvent.press(screen.getByRole('menuitem', { name: '수정' }));

    // iOS 에서는 메뉴가 완전히 닫힌 뒤 동작이 실행된다.
    const input = await screen.findByLabelText('수정할 메시지 입력');
    expect(input).toHaveDisplayValue('패딩이 안 보여요');
    expect(screen.getByText('메시지 수정 중')).toBeOnTheScreen();

    await fireEvent.changeText(input, '패딩이 안 보여요 (C구역)');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 수정 완료' }));

    expect(edit).toHaveBeenCalledWith(11, '패딩이 안 보여요 (C구역)');
    expect(send).not.toHaveBeenCalled();
    // 수정이 끝나면 수정 전에 쓰던 글을 되돌린다.
    await waitFor(() => expect(screen.getByLabelText('메시지 입력')).toHaveDisplayValue('쓰던 글'));
  });

  it('수정을 취소하면 요청하지 않고 쓰던 글을 되돌린다', async () => {
    const edit = jest.fn();
    const mine = {
      id: 11,
      content: '패딩이 안 보여요',
      isMine: true,
      isRead: true,
      isEdited: true,
      isDeleted: false,
      createdAt: new Date(2026, 6, 6, 15, 12),
    };
    mockUseChatRoom.mockReturnValue(
      result({ edit, sections: [{ date: '2026년 7월 6일', messages: [mine] }] }),
    );
    await render(<ChatRoomPage roomId={7} onBack={onBack} />);

    // 수정된 메시지에는 (수정됨) 을 붙인다.
    expect(screen.getByText('(수정됨)')).toBeOnTheScreen();
    await fireEvent(screen.getByText('패딩이 안 보여요'), 'longPress');
    await fireEvent.press(screen.getByRole('menuitem', { name: '수정' }));
    await fireEvent.press(await screen.findByRole('button', { name: '메시지 수정 취소' }));

    expect(edit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('메시지 입력')).toHaveDisplayValue('');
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
      mockUseChatRoom.mockReturnValue(
        result({ remove, sections: [{ date: '2026년 7월 6일', messages: [recent] }] }),
      );
      await render(<ChatRoomPage roomId={7} onBack={onBack} />);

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
      mockUseChatRoom.mockReturnValue(
        result({ sections: [{ date: '2026년 7월 6일', messages: [old] }] }),
      );
      await render(<ChatRoomPage roomId={7} onBack={onBack} />);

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
      mockUseChatRoom.mockReturnValue(
        result({ sections: [{ date: '2026년 7월 6일', messages: [deleted] }] }),
      );
      await render(<ChatRoomPage roomId={7} onBack={onBack} />);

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
      mockUseChatRoom.mockReturnValue(
        result({ remove, sections: [{ date: '2026년 7월 6일', messages: [recent] }] }),
      );
      await render(<ChatRoomPage roomId={7} onBack={onBack} />);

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
      mockUseChatRoom.mockReturnValue(
        result({ remove, sections: [{ date: '2026년 7월 6일', messages: [recent] }] }),
      );
      await render(<ChatRoomPage roomId={7} onBack={onBack} />);

      await fireEvent(screen.getByText('지울 메시지'), 'longPress');
      await fireEvent.press(screen.getByRole('menuitem', { name: '삭제' }));

      expect(
        await screen.findByText('메시지를 삭제하지 못했어요. 삭제 가능 시간이 지났습니다.'),
      ).toBeOnTheScreen();
    });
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
});
