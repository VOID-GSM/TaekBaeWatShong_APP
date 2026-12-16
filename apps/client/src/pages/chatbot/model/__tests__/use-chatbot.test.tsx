import { CHATBOT_REPLY_TIMEOUT, chatQueries, configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { useAskChatbot } from '@/features/ask-chatbot';
import { useHandoffChatbot } from '@/features/handoff-chatbot';

import { useChatbot } from '../use-chatbot';

type Route = (config: InternalAxiosRequestConfig) => { status?: number; data: unknown };

// 네트워크 대신 axios adapter 를 바꿔 끼운다(contact-staff 테스트와 같은 방식).
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

const calls: InternalAxiosRequestConfig[] = [];
const callKeys = () => calls.map((config) => `${config.method?.toUpperCase()} ${config.url}`);

function serve(routes: Record<string, Route>) {
  adapter.mockImplementation(async (config) => {
    const key = `${config.method?.toUpperCase()} ${config.url}`;
    calls.push(config);
    const route = routes[key];
    const { status = 200, data } = route ? route(config) : { status: 404, data: {} };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

const session = {
  id: 1,
  status: 'ACTIVE',
  handoffAvailable: true,
  handoffTarget: null,
  chatRoomId: null,
  handedOffAt: null,
  closedAt: null,
  createdAt: '2026-12-15T10:00:00',
};
const question = {
  id: 10,
  role: 'USER',
  content: '택배가 없어요',
  fallbackReason: null,
  handoffSuggestion: null,
  createdAt: '2026-12-15T10:00:10',
};
const reply = {
  id: 11,
  role: 'ASSISTANT',
  content: '학생부에 연결해 드릴까요?',
  fallbackReason: null,
  handoffSuggestion: { target: 'STUDENT_AFFAIRS', summary: '도착 완료인데 구역에 없음' },
  createdAt: '2026-12-15T10:00:15',
};
const room = {
  id: 7,
  type: 'STAFF',
  partner: {
    id: 9,
    name: '학생생활안전부',
    role: 'ADMIN',
    adminType: 'STAFF',
    studentNumber: '2101',
    withdrawn: false,
  },
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-12-15T10:01:00',
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

function useChatbotScreen(onConnected: (roomId: number) => void = jest.fn()) {
  const chatbot = useChatbot();
  const asker = useAskChatbot({ ensureSession: chatbot.ensureSession });
  const handoff = useHandoffChatbot({ ensureSession: chatbot.ensureSession, onConnected });
  return { chatbot, asker, handoff };
}

beforeEach(() => {
  adapter.mockReset();
  calls.length = 0;
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

describe('챗봇 상담', () => {
  it('진행 중인 상담이 없으면 첫 질문 때 상담을 한 번만 만들고, 답변을 대화에 붙인다', async () => {
    serve({
      'GET /chatbot/sessions/active': () => ({ data: { session: null } }),
      'POST /chatbot/sessions': () => ({ status: 201, data: session }),
      'POST /chatbot/sessions/1/messages': () => ({
        status: 201,
        data: { session, userMessage: question, reply },
      }),
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useChatbotScreen(), { wrapper });
    await waitFor(() => expect(result.current.chatbot.isPending).toBe(false));
    expect(result.current.chatbot.session).toBeNull();

    // 동시에 불려도 상담은 하나만 만든다.
    await act(async () => {
      await Promise.all([
        result.current.chatbot.ensureSession(),
        result.current.chatbot.ensureSession(),
      ]);
    });
    expect(callKeys().filter((key) => key === 'POST /chatbot/sessions')).toHaveLength(1);

    await act(async () => {
      await result.current.asker.ask('택배가 없어요');
    });
    const sent = calls.find(
      (config) => config.method === 'post' && config.url === '/chatbot/sessions/1/messages',
    );
    // 동기 답변이라 이 요청만 타임아웃을 늘린다.
    expect(sent?.timeout).toBe(CHATBOT_REPLY_TIMEOUT);
    expect(result.current.chatbot.session?.id).toBe(1);
    expect(result.current.chatbot.messages.map(({ id, isMine }) => [id, isMine])).toEqual([
      [10, true],
      [11, false],
    ]);
    expect(result.current.asker.pendingQuestion).toBeNull();
    await unmount();
  });

  it('이전 질문에 답변하는 중(409)이면 문구를 보이고 잠시 뒤 대화를 다시 받는다', async () => {
    jest.useFakeTimers();
    try {
      serve({
        'GET /chatbot/sessions/active': () => ({ data: { session } }),
        'GET /chatbot/sessions/1/messages': () => ({ data: { session, messages: [] } }),
        'POST /chatbot/sessions/1/messages': () => ({
          status: 409,
          data: { message: '이전 질문에 답변하는 중입니다. 답변을 받은 뒤 다시 질문해주세요.' },
        }),
      });
      const { wrapper } = createWrapper();
      const { result, unmount } = await renderHook(() => useChatbotScreen(), { wrapper });
      await waitFor(() => expect(result.current.chatbot.isPending).toBe(false));

      await act(async () => {
        await expect(result.current.asker.ask('또 질문')).rejects.toThrow();
      });
      expect(result.current.asker.error).toBe(
        '이전 질문에 답변하는 중입니다. 답변을 받은 뒤 다시 질문해주세요.',
      );

      const before = callKeys().filter((key) => key === 'GET /chatbot/sessions/1/messages').length;
      await act(async () => {
        jest.advanceTimersByTime(3_000);
      });
      await waitFor(() =>
        expect(
          callKeys().filter((key) => key === 'GET /chatbot/sessions/1/messages').length,
        ).toBeGreaterThan(before),
      );
      await unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  it('답변이 시간 초과되면 잠시 뒤 다시 확인하라고 안내한다', async () => {
    serve({
      'GET /chatbot/sessions/active': () => ({ data: { session } }),
      'GET /chatbot/sessions/1/messages': () => ({ data: { session, messages: [] } }),
      'POST /chatbot/sessions/1/messages': (config) => {
        throw new AxiosError('timeout of 30000ms exceeded', AxiosError.ECONNABORTED, config);
      },
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useChatbotScreen(), { wrapper });
    await waitFor(() => expect(result.current.chatbot.isPending).toBe(false));

    await act(async () => {
      await expect(result.current.asker.ask('질문')).rejects.toThrow();
    });
    expect(result.current.asker.error).toBe(
      '답변이 늦어지고 있어요. 잠시 뒤 대화를 다시 확인해 주세요.',
    );
    await unmount();
  });

  it('담당자에게 연결하면 고친 요약을 보내고 연결된 채팅방을 캐시에 넣어 연다', async () => {
    serve({
      'GET /chatbot/sessions/active': () => ({ data: { session } }),
      'GET /chatbot/sessions/1/messages': () => ({
        data: { session, messages: [question, reply] },
      }),
      'POST /chatbot/sessions/1/handoff': () => ({
        data: {
          session: { ...session, status: 'HANDED_OFF', handoffAvailable: false, chatRoomId: 7 },
          room,
          alreadyHandedOff: false,
        },
      }),
    });
    const onConnected = jest.fn();
    const { queryClient, wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useChatbotScreen(onConnected), {
      wrapper,
    });
    await waitFor(() => expect(result.current.chatbot.messages).toHaveLength(2));

    await act(async () => {
      result.current.handoff.open(result.current.chatbot.messages[1]?.handoffSuggestion);
    });
    expect(result.current.handoff.target).toBe('STUDENT_AFFAIRS');
    expect(result.current.handoff.summary).toBe('도착 완료인데 구역에 없음');

    await act(async () => {
      result.current.handoff.setSummary('  택배가 구역에 없어요  ');
    });
    await act(async () => {
      await result.current.handoff.submit();
    });

    const sent = calls.find((config) => config.url === '/chatbot/sessions/1/handoff');
    expect(JSON.parse(String(sent?.data))).toEqual({
      target: 'STUDENT_AFFAIRS',
      summary: '택배가 구역에 없어요',
    });
    expect(onConnected).toHaveBeenCalledWith(7);
    expect(result.current.handoff.isOpen).toBe(false);
    expect(queryClient.getQueryData(chatQueries.room(7).queryKey)?.id).toBe(7);
    await unmount();
  });

  it('연결할 담당자가 없으면(409) 서버 문구를 보이고 시트를 열어 둔다', async () => {
    serve({
      'GET /chatbot/sessions/active': () => ({ data: { session } }),
      'GET /chatbot/sessions/1/messages': () => ({ data: { session, messages: [] } }),
      'GET /chatbot/handoff/assignees': () => ({
        data: { assignees: [{ id: 21, name: '김학생' }] },
      }),
      'POST /chatbot/sessions/1/handoff': () => ({
        status: 409,
        data: {
          message: '지금 연결할 수 있는 학생회 담당자가 없습니다. 다른 연결 대상을 선택해주세요.',
        },
      }),
    });
    const onConnected = jest.fn();
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useChatbotScreen(onConnected), {
      wrapper,
    });
    await waitFor(() => expect(result.current.chatbot.isPending).toBe(false));

    await act(async () => {
      result.current.handoff.open();
    });
    await act(async () => {
      result.current.handoff.setTarget('STUDENT_COUNCIL');
    });
    // 한 명뿐이면 고르지 않아도 그 학생으로 정해진다.
    await waitFor(() => expect(result.current.handoff.council?.selectedId).toBe(21));
    await act(async () => {
      await result.current.handoff.submit();
    });

    expect(result.current.handoff.error).toBe(
      '지금 연결할 수 있는 학생회 담당자가 없습니다. 다른 연결 대상을 선택해주세요.',
    );
    expect(result.current.handoff.isOpen).toBe(true);
    expect(onConnected).not.toHaveBeenCalled();
    await unmount();
  });
});
