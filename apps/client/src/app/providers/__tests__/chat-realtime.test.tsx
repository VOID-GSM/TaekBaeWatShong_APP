// packages/api 에는 테스트 러너가 없어, 채팅 실시간 수신을 쓰는 이 앱에서 검증한다.
import type { IMessage } from '@stomp/stompjs';
import {
  applyChatRealtimeEvent,
  CHAT_REALTIME_DESTINATION,
  chatKeys,
  createChatRealtimeConnection,
  isChatRealtimeConnected,
} from '@taekbae/api';
import type { ChatMessage, ChatMessageList } from '@taekbae/types';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { useChatRealtimeConnected } from '@/entities/chat';

interface FakeClient {
  config: Record<string, unknown>;
  connectHeaders: Record<string, string>;
  beforeConnect: () => Promise<void>;
  onConnect: () => void;
  onWebSocketClose: () => void;
  activate: jest.Mock;
  deactivate: jest.Mock;
  subscribe: jest.Mock;
}

const clients: FakeClient[] = [];

jest.mock('@stomp/stompjs', () => ({
  Client: jest.fn().mockImplementation((config: Record<string, unknown>) => {
    const client = {
      config,
      connectHeaders: {},
      activate: jest.fn(),
      deactivate: jest.fn(() => Promise.resolve()),
      subscribe: jest.fn(),
    };
    clients.push(client as unknown as FakeClient);
    return client;
  }),
}));

function message(id: number, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id,
    roomId: 1,
    senderId: 2,
    senderName: '김택배',
    content: `메시지 ${id}`,
    isMine: false,
    isRead: false,
    createdAt: '2026-12-24T10:00:00',
    ...overrides,
  };
}

function frame(body: unknown): IMessage {
  return { body: JSON.stringify(body) } as IMessage;
}

let queryClient: QueryClient;

function seedMessages(messages: ChatMessage[], roomId = 1) {
  queryClient.setQueryData<ChatMessageList>(chatKeys.messages(roomId), { messages });
}

function messagesOf(roomId = 1) {
  return queryClient.getQueryData<ChatMessageList>(chatKeys.messages(roomId))?.messages;
}

beforeEach(() => {
  clients.length = 0;
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  queryClient.clear();
  jest.useRealTimers();
});

describe('applyChatRealtimeEvent', () => {
  it('MESSAGE 는 열어 둔 방에 넣고, 같은 id 는 한 번만 두며 최신이 앞에 오게 정렬한다', async () => {
    seedMessages([message(3), message(1)]);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await applyChatRealtimeEvent(queryClient, { type: 'MESSAGE', roomId: 1, message: message(2) });
    await applyChatRealtimeEvent(queryClient, { type: 'MESSAGE', roomId: 1, message: message(3) });

    expect(messagesOf()?.map(({ id }) => id)).toEqual([3, 2, 1]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.messages(1), exact: true });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms(), exact: true });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.room(1), exact: true });
  });

  /** 처음 조회는 이벤트 전에 서버에서 읽힌(메시지 2가 없는) 응답이 늦게 오고, 다음 조회는 메시지 2를 포함한다. */
  function observeMessagesWithLateStaleResponse() {
    let resolveStale: (value: ChatMessageList) => void = () => {};
    const queryFn = jest
      .fn<Promise<ChatMessageList>, []>()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveStale = resolve)))
      .mockResolvedValue({ messages: [message(2), message(1)] });
    const observer = new QueryObserver(queryClient, { queryKey: chatKeys.messages(1), queryFn });
    const unsubscribe = observer.subscribe(() => {});
    return {
      queryFn,
      unsubscribe,
      resolveStale: () => resolveStale({ messages: [message(1)] }),
    };
  }

  it('조회 중에 온 MESSAGE 를 늦게 도착한 이전 응답이 덮어쓰지 않는다', async () => {
    seedMessages([message(1)]);
    const { queryFn, unsubscribe, resolveStale } = observeMessagesWithLateStaleResponse();
    expect(queryFn).toHaveBeenCalledTimes(1);

    await applyChatRealtimeEvent(queryClient, { type: 'MESSAGE', roomId: 1, message: message(2) });
    resolveStale();

    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(messagesOf()?.map(({ id }) => id)).toEqual([2, 1]));
    unsubscribe();
  });

  it('방에 처음 들어가 받는 중에 온 MESSAGE 도 다시 받아 보여 준다', async () => {
    const { queryFn, unsubscribe, resolveStale } = observeMessagesWithLateStaleResponse();

    await applyChatRealtimeEvent(queryClient, { type: 'MESSAGE', roomId: 1, message: message(2) });
    resolveStale();

    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(messagesOf()?.map(({ id }) => id)).toEqual([2, 1]));
    unsubscribe();
  });

  it('열지 않은 방의 MESSAGE 는 메시지 캐시를 만들지 않고 방 목록만 다시 받는다', async () => {
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await applyChatRealtimeEvent(queryClient, { type: 'MESSAGE', roomId: 9, message: message(5) });

    expect(messagesOf(9)).toBeUndefined();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms(), exact: true });
  });

  it('상대가 읽은 READ 는 내가 보낸 메시지를 읽음으로 바꾼다', async () => {
    seedMessages([message(2, { isMine: true, senderId: 1 }), message(1)]);

    await applyChatRealtimeEvent(queryClient, { type: 'READ', roomId: 1, readerId: 2 });

    expect(messagesOf()?.map(({ isRead }) => isRead)).toEqual([true, false]);
  });

  it('내가 읽은 READ 는 메시지를 바꾸지 않는다', async () => {
    const seeded = [message(2, { isMine: true, senderId: 1 })];
    seedMessages(seeded);

    await applyChatRealtimeEvent(queryClient, { type: 'READ', roomId: 1, readerId: 1 });

    expect(messagesOf()).toEqual(seeded);
  });

  it('모르는 이벤트는 무시한다', async () => {
    seedMessages([message(1)]);
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await applyChatRealtimeEvent(queryClient, { type: 'TYPING', roomId: 1 });

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('createChatRealtimeConnection', () => {
  function connect(getAccessToken: () => Promise<string | null> = async () => 'token-1') {
    const connection = createChatRealtimeConnection({
      url: 'wss://example.test/ws-chat',
      getAccessToken,
      queryClient,
    });
    connection.start();
    const client = clients[clients.length - 1];
    if (!client) throw new Error('STOMP client 가 만들어지지 않았다');
    return { connection, client };
  }

  function wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }

  it('서버 주소·하트비트와 React Native 용 프레임 설정으로 만든다', () => {
    const { client } = connect();

    expect(client.config).toMatchObject({
      brokerURL: 'wss://example.test/ws-chat',
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
    });
    expect(client.activate).toHaveBeenCalledTimes(1);
  });

  it('연결할 때마다 새 액세스 토큰을 CONNECT 헤더에 넣는다', async () => {
    const getAccessToken = jest
      .fn<Promise<string | null>, []>()
      .mockResolvedValueOnce('token-1')
      .mockResolvedValueOnce('token-2');
    const { client } = connect(getAccessToken);

    await client.beforeConnect();
    expect(client.connectHeaders).toEqual({ Authorization: 'Bearer token-1' });
    // 토큰 만료(4001)로 닫힌 뒤 다시 연결할 때
    await client.beforeConnect();
    expect(client.connectHeaders).toEqual({ Authorization: 'Bearer token-2' });
  });

  it('연결되면 개인 큐를 구독하고, 상태를 연결됨으로 바꾸고, 방 목록을 다시 받는다', async () => {
    const { result } = await renderHook(() => useChatRealtimeConnected(), { wrapper });
    const { client } = connect();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
    expect(result.current).toBe(false);

    await act(async () => client.onConnect());

    expect(client.subscribe).toHaveBeenCalledWith(CHAT_REALTIME_DESTINATION, expect.any(Function));
    expect(result.current).toBe(true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms() });

    await act(async () => client.onWebSocketClose());
    expect(result.current).toBe(false);
  });

  it('구독으로 받은 이벤트를 캐시에 반영하고, 형식이 틀린 프레임은 무시한다', async () => {
    seedMessages([message(1)]);
    const { client } = connect();
    client.onConnect();
    const onFrame = client.subscribe.mock.calls[0]?.[1] as (frame: IMessage) => void;

    onFrame({ body: 'not json' } as IMessage);
    onFrame(frame({ type: 'MESSAGE' }));
    onFrame(frame({ type: 'MESSAGE', roomId: 1, message: message(2), unreadCount: 1 }));

    await waitFor(() => expect(messagesOf()?.map(({ id }) => id)).toEqual([2, 1]));
  });

  it('멈춘 이전 연결의 소켓이 늦게 닫혀도 새 연결의 상태를 끊김으로 바꾸지 않는다', async () => {
    const previous = connect();
    previous.client.onConnect();
    await previous.connection.stop();
    const next = connect();
    next.client.onConnect();
    expect(isChatRealtimeConnected()).toBe(true);

    previous.client.onWebSocketClose();

    expect(isChatRealtimeConnected()).toBe(true);
    await next.connection.stop();
  });

  it('토큰을 받지 못하면 연결을 멈추고 30초 뒤 다시 시도한다', async () => {
    jest.useFakeTimers();
    const { client } = connect(async () => null);

    await client.beforeConnect();

    expect(client.deactivate).toHaveBeenCalledTimes(1);
    expect(client.activate).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(client.activate).toHaveBeenCalledTimes(2);
  });

  it('멈추면 연결을 닫고 다시 시도하지 않는다', async () => {
    jest.useFakeTimers();
    const { connection, client } = connect(async () => null);
    await client.beforeConnect();

    await connection.stop();
    await jest.advanceTimersByTimeAsync(30_000);

    expect(client.activate).toHaveBeenCalledTimes(1);
    expect(client.deactivate).toHaveBeenCalledTimes(2);
    expect(isChatRealtimeConnected()).toBe(false);
  });
});
