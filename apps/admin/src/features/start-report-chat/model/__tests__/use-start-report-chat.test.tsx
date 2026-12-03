import { chatKeys, configureApi, reportKeys } from '@taekbae/api';
import type { AdminReport } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { useStartReportChat } from '../use-start-report-chat';

type Route = (config: InternalAxiosRequestConfig) => { status?: number; data: unknown };

// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// packages/api 가 default export 의 create 를 쓰므로 같은 객체의 원본을 잡아 둔다.
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

/** `METHOD /path` 별 응답. 등록하지 않은 요청은 404. */
function serve(routes: Record<string, Route>) {
  adapter.mockImplementation(async (config) => {
    const route = routes[`${config.method?.toUpperCase()} ${config.url}`];
    const { status = 200, data } = route ? route(config) : { status: 404, data: {} };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

const student = { id: 1, name: '김민준', role: 'STUDENT' as const, studentNumber: '20614' };
const room = (partner: unknown) => ({
  id: 7,
  type: 'DRIVER',
  partner,
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-07-06T15:00:00',
});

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

async function setup() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useStartReportChat(), { wrapper });
  return { result, invalidate };
}

beforeEach(() => {
  adapter.mockReset();
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

describe('useStartReportChat', () => {
  it('chatRoomId 가 있으면 요청 없이 그 방을 돌려준다', async () => {
    const { result } = await setup();
    await act(async () => {
      await expect(result.current.start({ ...report, chatRoomId: 9 })).resolves.toBe(9);
    });
    expect(adapter).not.toHaveBeenCalled();
  });

  it('없으면 신고 채팅 API 로 방을 열고 채팅·신고 목록을 무효화한다', async () => {
    serve({ 'POST /report/3/chat': () => ({ status: 201, data: room(student) }) });
    const { result, invalidate } = await setup();
    await act(async () => {
      await expect(result.current.start(report)).resolves.toBe(7);
    });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms(), exact: true });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: reportKeys.all });
  });

  it('다른 관리자가 먼저 시작한 신고(409)는 서버 문구로 실패하고 error 에 남긴다', async () => {
    const message = '다른 관리자가 이미 채팅을 시작한 분실 신고입니다.';
    serve({ 'POST /report/3/chat': () => ({ status: 409, data: { message } }) });
    const { result } = await setup();
    await act(async () => {
      await expect(result.current.start(report)).rejects.toThrow(message);
    });
    // mutation 상태는 notifyManager 가 다음 틱에 알려, 느린 CI 에서는 act 가 끝난 뒤에 반영될 수 있다.
    await waitFor(() => expect(result.current.error?.message).toBe(message));
    expect(result.current.isPending).toBe(false);
  });
});
