import { chatQueries, configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { NO_STAFF_MESSAGE } from '../staff-room';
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
  adminType: 'STAFF',
  studentNumber: null,
  withdrawn: false,
  blocked: false,
};
// 택배기사도 role 은 ADMIN 이다. 이름순으로 학생생활안전부보다 앞에 온다(#44).
const driver = {
  id: 3,
  name: '김기사',
  role: 'ADMIN',
  adminType: 'DRIVER',
  studentNumber: null,
  withdrawn: false,
  blocked: false,
};
const teacher = {
  id: 5,
  name: '이선생',
  role: 'TEACHER',
  studentNumber: null,
  withdrawn: false,
  blocked: false,
};
const withdrawnAdmin = {
  id: 4,
  name: '탈퇴한 사용자',
  role: 'ADMIN',
  studentNumber: null,
  withdrawn: true,
  blocked: false,
};
const room = {
  id: 7,
  type: 'STAFF',
  partner: admin,
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-07-06T15:00:00',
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

  it('탈퇴한 관리자와의 방·상대는 건너뛰고 채팅할 수 있는 관리자와 방을 만든다', async () => {
    serve({
      'GET /chat/partners': () => ({
        data: { partners: [withdrawnAdmin, teacher, admin], hasNext: false },
      }),
      'POST /chat/rooms': (config) => {
        expect(JSON.parse(String(config.data))).toEqual({ partnerId: 9 });
        return { data: room };
      },
    });
    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(chatQueries.rooms().queryKey, {
      totalUnreadCount: 0,
      rooms: [{ ...room, id: 3, partner: withdrawnAdmin }],
    });
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).resolves.toBe(7);
    });
    expect(calls).toEqual(['GET /chat/partners', 'POST /chat/rooms']);
    await unmount();
  });

  it('택배기사와의 방·상대는 건너뛰고 학생생활안전부와 방을 만든다', async () => {
    serve({
      'GET /chat/partners': () => ({
        data: { partners: [driver, teacher, admin], hasNext: false },
      }),
      'POST /chat/rooms': (config) => {
        expect(JSON.parse(String(config.data))).toEqual({ partnerId: 9 });
        return { data: room };
      },
    });
    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(chatQueries.rooms().queryKey, {
      totalUnreadCount: 0,
      rooms: [{ ...room, id: 3, partner: driver }],
    });
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).resolves.toBe(7);
    });
    expect(calls).toEqual(['GET /chat/partners', 'POST /chat/rooms']);
    await unmount();
  });

  it('택배기사만 있으면 안내 문구로 실패한다', async () => {
    serve({
      'GET /chat/partners': () => ({ data: { partners: [driver, teacher], hasNext: false } }),
    });
    const { wrapper } = createWrapper();
    const { result, unmount } = await renderHook(() => useStartStaffChat(), { wrapper });

    await act(async () => {
      await expect(result.current.startStaffChat()).rejects.toThrow(NO_STAFF_MESSAGE);
    });
    expect(calls).toEqual(['GET /chat/partners']);
    await unmount();
  });

  it('adminType·withdrawn 이 없는 구버전 응답의 관리자도 담당자로 본다', async () => {
    const { withdrawn: _withdrawn, adminType: _adminType, ...legacyAdmin } = admin;
    serve({
      'GET /chat/partners': () => ({ data: { partners: [legacyAdmin], hasNext: false } }),
      'POST /chat/rooms': () => ({ data: { ...room, partner: legacyAdmin } }),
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
