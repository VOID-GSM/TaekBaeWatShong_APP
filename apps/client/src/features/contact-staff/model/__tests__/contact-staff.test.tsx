import { chatQueries, configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { NO_STAFF_MESSAGE } from '../staff-room';
import { useRequestWithdrawal, WITHDRAWAL_REQUEST_MESSAGE } from '../use-request-withdrawal';
import { useStartStaffChat } from '../use-start-staff-chat';

type Route = (config: InternalAxiosRequestConfig) => { status?: number; data: unknown };

// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// packages/api 가 default export 의 create 를 쓰므로 같은 객체의 원본을 잡아 둔다.
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

const calls: string[] = [];
/** `METHOD /path` 별 응답. 등록하지 않은 요청은 404. 보낸 요청은 `calls` 에 쌓인다. */
function serve(routes: Record<string, Route>) {
  adapter.mockImplementation(async (config) => {
    const key = `${config.method?.toUpperCase()} ${config.url}`;
    calls.push(key);
    const route = routes[key];
    const { status = 200, data } = route ? route(config) : { status: 404, data: {} };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

const admin = {
  id: 9,
  name: '학생생활안전부',
  role: 'ADMIN',
  studentNumber: null,
  withdrawn: false,
};
const teacher = { id: 5, name: '이선생', role: 'TEACHER', studentNumber: null, withdrawn: false };
const room = {
  id: 7,
  type: 'DRIVER',
  partner: admin,
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-07-06T15:00:00',
};
const message = (content: string) => ({
  id: 1,
  roomId: 7,
  senderId: 3,
  senderName: '김학생',
  content,
  isMine: true,
  isRead: false,
  createdAt: '2026-12-07T10:00:00',
});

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

beforeEach(() => {
  adapter.mockReset();
  calls.length = 0;
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

describe('useStartStaffChat', () => {
  it('알고 있는 담당자 방이 있으면 요청 없이 돌려준다', async () => {
    serve({});
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useStartStaffChat({ staffRoomId: 7 }), {
      wrapper,
    });

    await act(async () => {
      await expect(result.current.startStaffChat()).resolves.toBe(7);
    });
    expect(calls).toEqual([]);
    await unmount();
  });

  it('캐시된 채팅 목록에 담당자 방이 있으면 그 방을 쓴다', async () => {
    serve({});
    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(chatQueries.rooms().queryKey, { totalUnreadCount: 0, rooms: [room] });
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).resolves.toBe(7);
    });
    expect(calls).toEqual([]);
    await unmount();
  });

  it('담당자 방이 없으면 관리자를 찾아 방을 만든다', async () => {
    serve({
      'GET /chat/partners': () => ({ data: { partners: [teacher, admin], hasNext: false } }),
      'POST /chat/rooms': (config) => {
        expect(JSON.parse(String(config.data))).toEqual({ partnerId: 9 });
        return { data: room };
      },
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).resolves.toBe(7);
    });
    await unmount();
  });

  it('채팅할 관리자가 없으면 안내 문구로 실패한다', async () => {
    serve({
      'GET /chat/partners': () => ({ data: { partners: [teacher], hasNext: false } }),
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).rejects.toThrow(NO_STAFF_MESSAGE);
    });
    await waitFor(() => expect(result.current.error?.message).toBe(NO_STAFF_MESSAGE));
    await unmount();
  });
});

describe('useRequestWithdrawal', () => {
  it('담당자 방을 만들고 탈퇴 요청 메시지를 보낸 뒤 roomId 를 돌려준다', async () => {
    const sent: unknown[] = [];
    serve({
      'GET /chat/partners': () => ({ data: { partners: [admin], hasNext: false } }),
      'POST /chat/rooms': () => ({ data: room }),
      'POST /chat/rooms/7/messages': (config) => {
        const body = JSON.parse(String(config.data)) as { content: string };
        sent.push(body);
        return { data: message(body.content) };
      },
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useRequestWithdrawal(), { wrapper });

    await act(async () => {
      await expect(result.current.requestWithdrawal()).resolves.toBe(7);
    });
    expect(sent).toEqual([{ content: WITHDRAWAL_REQUEST_MESSAGE }]);
    expect(calls.indexOf('POST /chat/rooms')).toBeLessThan(
      calls.indexOf('POST /chat/rooms/7/messages'),
    );
    expect(result.current.error).toBeNull();
    await unmount();
  });

  it('관리자가 없으면 메시지를 보내지 않고 안내 문구를 error 에 둔다', async () => {
    serve({
      'GET /chat/partners': () => ({ data: { partners: [], hasNext: false } }),
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useRequestWithdrawal(), { wrapper });

    await act(async () => {
      await expect(result.current.requestWithdrawal()).rejects.toThrow(NO_STAFF_MESSAGE);
    });
    await waitFor(() => expect(result.current.error).toBe(NO_STAFF_MESSAGE));
    expect(calls.some((call) => call.endsWith('/messages'))).toBe(false);
    await unmount();
  });

  it('메시지 전송이 실패하면 던지고 error 에 문구를 둔다', async () => {
    serve({
      'GET /chat/partners': () => ({ data: { partners: [admin], hasNext: false } }),
      'POST /chat/rooms': () => ({ data: room }),
      'POST /chat/rooms/7/messages': () => ({ status: 500, data: { message: '서버 오류' } }),
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useRequestWithdrawal(), { wrapper });

    await act(async () => {
      await expect(result.current.requestWithdrawal()).rejects.toThrow();
    });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.isRequesting).toBe(false);
    await unmount();
  });
});
