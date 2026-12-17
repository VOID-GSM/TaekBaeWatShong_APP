import { configureApi } from '@taekbae/api';
import { TERMS_VERSION } from '@taekbae/legal';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { useTermsAgreementStore } from '@/features/agree-terms';

import { ChatbotPage } from '../chatbot-page';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
const getItemAsync = jest.mocked(SecureStore.getItemAsync);
const CONSENT_KEY = 'taekbaewatshong.terms.chatbotAgreedVersion.7';

jest.setTimeout(15_000);

// 네트워크 대신 axios adapter 를 바꿔 끼운다(use-chatbot 테스트와 같은 방식).
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
type Route = (config: InternalAxiosRequestConfig) => unknown;

function serve(routes: Record<string, Route>) {
  adapter.mockImplementation(async (config) => {
    const route = routes[`${config.method?.toUpperCase()} ${config.url}`];
    if (!route) throw new Error(`예상하지 못한 요청: ${config.method} ${config.url}`);
    return { data: await route(config), status: 200, statusText: '', headers: {}, config };
  });
}

const session = (id: number) => ({
  id,
  status: 'ACTIVE',
  handoffAvailable: true,
  createdAt: '2026-12-15T10:00:00',
});
const message = (id: number, role: string, content: string) => ({
  id,
  role,
  content,
  createdAt: '2026-12-15T10:00:10',
});
const room = {
  id: 7,
  type: 'COUNCIL',
  partner: { id: 22, name: '이학생', role: 'STUDENT', studentNumber: null },
  unreadCount: 0,
  createdAt: '2026-12-15T10:01:00',
};

const onOpenRoom = jest.fn();
async function renderPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <ChatbotPage onBack={jest.fn()} onOpenRoom={onOpenRoom} />
    </QueryClientProvider>,
  );
}

const oldChat = {
  'GET /chatbot/sessions/active': () => ({ session: session(1) }),
  'GET /chatbot/sessions/1/messages': () => ({
    session: session(1),
    messages: [message(1, 'USER', '예전 질문'), message(2, 'ASSISTANT', '예전 답변')],
  }),
};

beforeEach(() => {
  adapter.mockReset();
  onOpenRoom.mockClear();
  useTermsAgreementStore.setState({ status: 'agreed', userId: 7 });
  getItemAsync.mockReset().mockResolvedValue(TERMS_VERSION);
  jest.mocked(SecureStore.setItemAsync).mockReset().mockResolvedValue(undefined);
  jest.mocked(SecureStore.deleteItemAsync).mockReset().mockResolvedValue(undefined);
  jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

afterEach(() => jest.restoreAllMocks());

describe('ChatbotPage', () => {
  it.each([
    ['동의한 적이 없으면', null],
    ['예전 버전에만 동의했으면', '2000-01-01'],
  ])('%s 질문을 막고, 동의하면 입력창을 연다', async (_, version) => {
    getItemAsync.mockResolvedValue(version);
    serve(oldChat);
    await renderPage();

    const submit = await screen.findByRole('button', { name: '동의하고 챗봇 시작하기' });
    expect(submit).toBeDisabled();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(submit);

    expect(await screen.findByLabelText('메시지 입력')).toBeOnTheScreen();
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(CONSENT_KEY, TERMS_VERSION);
  });

  it('동의를 저장하지 못하면 안내하고 질문을 계속 막는다', async () => {
    getItemAsync.mockResolvedValue(null);
    jest.mocked(SecureStore.setItemAsync).mockRejectedValue(new Error('storage'));
    serve(oldChat);
    await renderPage();

    await fireEvent.press(await screen.findByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: '동의하고 챗봇 시작하기' }));

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();
  });

  it('동의하지 않아도 담당자 연결은 할 수 있다', async () => {
    getItemAsync.mockResolvedValue(null);
    serve(oldChat);
    await renderPage();
    await screen.findByRole('button', { name: '동의하고 챗봇 시작하기' });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '담당자 연결' })).not.toBeDisabled(),
    );
  });

  it('메뉴에서 동의를 철회하면 질문을 다시 막는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    serve(oldChat);
    await renderPage();
    await screen.findByText('예전 답변');

    await fireEvent.press(screen.getByRole('button', { name: '상담 메뉴' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: '챗봇 동의 철회' }));

    expect(await screen.findByRole('button', { name: '동의하고 챗봇 시작하기' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('메시지 입력')).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(CONSENT_KEY);
  });

  it('질문을 보내면 답변을 기다리는 동안에도 입력창이 바로 비워진다', async () => {
    let answer: (value: unknown) => void = () => {};
    serve({
      ...oldChat,
      'POST /chatbot/sessions/1/messages': () => new Promise((resolve) => (answer = resolve)),
    });
    await renderPage();
    await screen.findByText('예전 답변');

    const input = screen.getByLabelText('메시지 입력');
    await fireEvent.changeText(input, '새 질문');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));

    expect(await screen.findByText('답변을 준비하고 있어요…')).toBeOnTheScreen();
    expect(input).toHaveDisplayValue('');
    expect(screen.getByText('새 질문')).toBeOnTheScreen();

    await waitFor(() => expect(adapter.mock.calls.at(-1)?.[0].method).toBe('post'));
    await act(async () => {
      answer({
        session: session(1),
        userMessage: message(3, 'USER', '새 질문'),
        reply: message(4, 'ASSISTANT', '새 답변'),
      });
    });
    expect(await screen.findByText('새 답변')).toBeOnTheScreen();
  });

  it('새 상담을 시작하면 이전 대화와 쓰던 글이 사라진다', async () => {
    // iOS 는 시트가 사라진 뒤(onDismiss) 동작을 부르는데 테스트 렌더러는 onDismiss 를 부르지 않는다.
    jest.replaceProperty(Platform, 'OS', 'android');
    serve({
      ...oldChat,
      'POST /chatbot/sessions': () => session(2),
      'GET /chatbot/sessions/2/messages': () => ({ session: session(2), messages: [] }),
    });
    await renderPage();
    await screen.findByText('예전 질문');
    await fireEvent.changeText(screen.getByLabelText('메시지 입력'), '쓰던 글');

    await fireEvent.press(screen.getByRole('button', { name: '상담 메뉴' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: '새 상담 시작' }));

    await waitFor(() => expect(screen.queryByText('예전 질문')).toBeNull());
    expect(screen.queryByText('예전 답변')).toBeNull();
    await waitFor(() => expect(screen.getByLabelText('메시지 입력')).toHaveDisplayValue(''));
  });

  it('담당자 연결을 요청할 수 없는 상담이면 연결 버튼을 막는다', async () => {
    const closed = { ...session(1), status: 'HANDED_OFF', handoffAvailable: false };
    serve({ ...oldChat, 'GET /chatbot/sessions/active': () => ({ session: closed }) });
    await renderPage();
    await screen.findByText('예전 답변');

    expect(screen.getByRole('button', { name: '담당자 연결' })).toBeDisabled();
  });

  it('학생회는 이야기할 학생을 골라야 연결되고, 고른 학생을 서버에 보낸다', async () => {
    let body: unknown;
    serve({
      ...oldChat,
      'GET /chatbot/handoff/assignees': (config) => ({
        assignees:
          config.params.target === 'STUDENT_COUNCIL'
            ? [
                { id: 21, name: '김학생' },
                { id: 22, name: '이학생' },
              ]
            : [],
      }),
      'POST /chatbot/sessions/1/handoff': (config) => {
        body = JSON.parse(String(config.data));
        return { session: session(1), room, alreadyHandedOff: false };
      },
    });
    await renderPage();
    await screen.findByText('예전 답변');
    await fireEvent.press(screen.getByRole('button', { name: '담당자 연결' }));

    expect(screen.getByText('학생생활안전부')).toBeOnTheScreen();
    expect(screen.getByText('VOID')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: '이학생' })).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: /^학생회/ }));
    const council = await screen.findByRole('radio', { name: '이학생' });
    expect(screen.getByRole('button', { name: '연결하기' })).toBeDisabled();

    await fireEvent.press(council);
    await fireEvent.press(screen.getByRole('button', { name: '연결하기' }));

    await waitFor(() => expect(onOpenRoom).toHaveBeenCalledWith(7));
    expect(body).toEqual({ target: 'STUDENT_COUNCIL', assigneeId: 22 });
  });

  it.each([
    {
      name: '한 명이면 이름을 보이고 그 선생님을 지정한다',
      assignees: () => ({ assignees: [{ id: 31, name: '박선생' }] }),
      label: '학생생활안전부 박선생 선생님',
      expected: { target: 'STUDENT_AFFAIRS', assigneeId: 31 },
    },
    {
      name: '여러 명이면 부서만 보이고 서버가 고르게 한다',
      assignees: () => ({
        assignees: [
          { id: 31, name: '박선생' },
          { id: 32, name: '최선생' },
        ],
      }),
      label: '학생생활안전부',
      expected: { target: 'STUDENT_AFFAIRS' },
    },
    {
      name: '목록을 받지 못해도 부서만 보이고 연결할 수 있다',
      assignees: () => {
        throw new Error('network');
      },
      label: '학생생활안전부',
      expected: { target: 'STUDENT_AFFAIRS' },
    },
  ])('학생생활안전부는 $name', async ({ assignees, label, expected }) => {
    let body: unknown;
    const served = jest.fn(assignees);
    serve({
      ...oldChat,
      'GET /chatbot/handoff/assignees': served,
      'POST /chatbot/sessions/1/handoff': (config) => {
        body = JSON.parse(String(config.data));
        return { session: session(1), room, alreadyHandedOff: false };
      },
    });
    await renderPage();
    await screen.findByText('예전 답변');
    await fireEvent.press(screen.getByRole('button', { name: '담당자 연결' }));
    await waitFor(() => expect(served).toHaveBeenCalled());

    expect(await screen.findByText(label)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: /^학생생활안전부/ }));
    await fireEvent.press(screen.getByRole('button', { name: '연결하기' }));

    await waitFor(() => expect(onOpenRoom).toHaveBeenCalledWith(7));
    expect(body).toEqual(expected);
  });

  it('담당자 연결 시트는 손잡이를 충분히 끌어 내리면 닫히고, 조금만 끌면 남는다', async () => {
    serve(oldChat);
    await renderPage();
    await screen.findByText('예전 답변');
    await fireEvent.press(screen.getByRole('button', { name: '담당자 연결' }));

    const drag = async (distance: number) => {
      const handle = screen.getByTestId('handoff-sheet-handle');
      const event = (y: number, time: number) => ({
        nativeEvent: { touches: [], changedTouches: [] },
        touchHistory: {
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: time,
          touchBank: [
            {
              touchActive: true,
              startPageX: 0,
              startPageY: 0,
              startTimeStamp: 1,
              currentPageX: 0,
              currentPageY: y,
              currentTimeStamp: time,
              previousPageX: 0,
              previousPageY: 0,
              previousTimeStamp: 1,
            },
          ],
        },
      });
      await act(async () => {
        handle.props.onResponderGrant(event(0, 1));
        handle.props.onResponderMove(event(distance, 1_000));
        handle.props.onResponderRelease(event(distance, 1_000));
      });
    };

    await drag(20);
    expect(screen.getByText('담당자에게 연결')).toBeOnTheScreen();
    await drag(200);
    await waitFor(() => expect(screen.queryByText('담당자에게 연결')).toBeNull());
  });
});
