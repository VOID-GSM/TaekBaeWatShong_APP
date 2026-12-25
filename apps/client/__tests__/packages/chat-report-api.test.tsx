import {
  chatKeys,
  configureApi,
  fetchChatReport,
  fetchChatReports,
  processChatReport,
  useProcessChatReportMutation,
} from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

// packages/api 에 jest 가 아직 없어 앱에서 공개 API 로 검증한다(chat-api.test 와 같은 방식).
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(data: unknown) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => ({
    data,
    status: 200,
    statusText: '',
    headers: {},
    config,
  }));
}

const lastConfig = () => adapter.mock.calls.at(-1)?.[0];

// 서버 ChatReportResponse 그대로의 응답. 상대 정보에 blocked 는 오지 않는다.
const report = {
  id: 1,
  reason: 'ABUSE',
  reasonDescription: '욕설·비하·괴롭힘',
  detail: null,
  status: 'RECEIVED',
  reporter: {
    id: 2,
    name: '김민준',
    role: 'STUDENT',
    adminType: null,
    studentNumber: '2614',
    withdrawn: false,
    voidTeam: false,
  },
  message: {
    id: 250,
    roomId: 7,
    sender: { id: 3, name: '박서준', role: 'STUDENT', studentNumber: null, withdrawn: false },
    content: '부적절한 메시지',
    hidden: false,
    createdAt: '2026-12-08T09:59:00',
  },
  processedByName: null,
  processedAt: null,
  createdAt: '2026-12-08T10:00:00',
};

beforeEach(() => {
  adapter.mockReset();
  configureApi({ baseURL: 'https://api.example.test', getAccessToken: async () => 'token-1' });
});

describe('채팅 신고 요청 함수', () => {
  it('GET /chat/reports 에 상태 필터를 보내고 목록을 꺼낸다', async () => {
    respond({ reports: [report] });

    const reports = await fetchChatReports({ status: 'RECEIVED' });

    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ id: 1, reasonDescription: '욕설·비하·괴롭힘' });
    expect(lastConfig()?.url).toBe('/chat/reports');
    expect(lastConfig()?.params).toEqual({ status: 'RECEIVED' });
  });

  it('앱이 모르는 사유·상태가 와도 목록 전체를 실패시키지 않는다', async () => {
    respond({ reports: [{ ...report, reason: 'NEW_REASON', status: 'ON_HOLD' }, report] });

    await expect(fetchChatReports()).resolves.toHaveLength(2);
  });

  it('GET /chat/reports/{id} 로 상세를 조회한다', async () => {
    respond(report);

    await expect(fetchChatReport(1)).resolves.toMatchObject({ id: 1 });
    expect(lastConfig()?.url).toBe('/chat/reports/1');
  });

  it('PATCH /chat/reports/{id} 로 처리 상태와 숨김 여부를 보낸다', async () => {
    respond({ ...report, status: 'RESOLVED' });

    await processChatReport(1, { status: 'RESOLVED', hideMessage: true });

    expect(lastConfig()?.method).toBe('patch');
    expect(lastConfig()?.url).toBe('/chat/reports/1');
    expect(JSON.parse(lastConfig()?.data)).toEqual({ status: 'RESOLVED', hideMessage: true });
  });
});

describe('useProcessChatReportMutation', () => {
  async function setup() {
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
    });
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const { result } = await renderHook(() => useProcessChatReportMutation(), {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    return { result, invalidate };
  }

  it('메시지를 숨기면 신고 목록과 채팅방을 다시 받는다', async () => {
    respond({ ...report, status: 'RESOLVED' });
    const { result, invalidate } = await setup();

    await act(async () => {
      await result.current.mutateAsync({ reportId: 1, status: 'RESOLVED', hideMessage: true });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.allReports() });
  });

  it('숨기지 않으면 신고 목록만 다시 받는다', async () => {
    respond({ ...report, status: 'REJECTED' });
    const { result, invalidate } = await setup();

    await act(async () => {
      await result.current.mutateAsync({ reportId: 1, status: 'REJECTED', hideMessage: false });
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.allReports() });
  });
});
