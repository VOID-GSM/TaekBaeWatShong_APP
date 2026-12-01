import { configureApi, parcelKeys } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

import { useAssignParcelZone } from '../use-assign-parcel-zone';

// 네트워크 대신 axios adapter 를 바꿔 끼운다 (@taekbae/api 는 내부 경로를 mock 할 수 없다).
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// packages/api 가 default export 의 create 를 쓰므로 같은 객체의 원본을 잡아 둔다.
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(status: number, data: unknown) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => {
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw new AxiosError('error', undefined, config, undefined, response);
    }
    return response;
  });
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { invalidate, wrapper };
}

const assigned = {
  id: 7,
  invoiceNumber: '604122378890',
  zone: 'B',
  status: 'ARRIVED',
  arrivedAt: '2026-07-07T09:48:00',
};

beforeEach(() => {
  adapter.mockReset();
  configureApi({ baseURL: 'https://api.example.test', getAccessToken: async () => 'token-1' });
});

describe('useAssignParcelZone', () => {
  it('PATCH /parcel/{id}/zone 을 보내고, 성공하면 true 를 돌려주며 택배 쿼리를 invalidate 한다', async () => {
    respond(200, assigned);
    const { invalidate, wrapper } = setup();
    const { result } = await renderHook(() => useAssignParcelZone(), { wrapper });

    await act(async () => {
      await expect(result.current.assign(7, 'B')).resolves.toBe(true);
    });

    const config = adapter.mock.calls[0]?.[0];
    expect(config?.method).toBe('patch');
    expect(config?.url).toBe('/parcel/7/zone');
    expect(JSON.parse(String(config?.data))).toEqual({ zone: 'B' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
    await waitFor(() =>
      expect(result.current).toMatchObject({ pendingParcelId: null, error: null }),
    );
  });

  it('요청 중에는 그 택배 ID 를 pendingParcelId 로 준다', async () => {
    let release = () => {};
    adapter.mockImplementationOnce(
      (config) =>
        new Promise((resolve) => {
          release = () =>
            resolve({ data: assigned, status: 200, statusText: '', headers: {}, config });
        }),
    );
    const { wrapper } = setup();
    const { result } = await renderHook(() => useAssignParcelZone(), { wrapper });

    let pending: Promise<boolean> | null = null;
    await act(async () => {
      pending = result.current.assign(7, 'B');
    });
    // react-query 는 상태 변경을 다음 타이머에 알린다 — 느린 환경에서도 통과하게 기다린다.
    await waitFor(() => expect(result.current.pendingParcelId).toBe(7));
    // 요청이 adapter 까지 가야 release 가 채워진다.
    await waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));

    await act(async () => {
      release();
      await expect(pending).resolves.toBe(true);
    });
    await waitFor(() => expect(result.current.pendingParcelId).toBeNull());
  });

  it('실패하면 false 를 돌려주고 서버 문구를 error 로 준다', async () => {
    respond(404, { message: '택배를 찾을 수 없습니다.' });
    const { invalidate, wrapper } = setup();
    const { result } = await renderHook(() => useAssignParcelZone(), { wrapper });

    await act(async () => {
      await expect(result.current.assign(7, 'C')).resolves.toBe(false);
    });

    await waitFor(() => expect(result.current.error).toBe('택배를 찾을 수 없습니다.'));
    // 응답 유실이면 서버에는 배정됐을 수 있어 실패해도 다시 불러온다.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: parcelKeys.all });
  });

  it('리렌더 전에 연달아 호출하면 첫 요청만 보내고, 끝난 뒤에는 다시 배정할 수 있다', async () => {
    respond(404, { message: '택배를 찾을 수 없습니다.' });
    const { wrapper } = setup();
    const { result } = await renderHook(() => useAssignParcelZone(), { wrapper });

    await act(async () => {
      const { assign } = result.current;
      const first = assign(7, 'B');
      expect(assign(7, 'C')).toBeNull();
      await expect(first).resolves.toBe(false);
    });
    expect(adapter).toHaveBeenCalledTimes(1);

    respond(200, assigned);
    await act(async () => {
      await expect(result.current.assign(7, 'B')).resolves.toBe(true);
    });
    expect(adapter).toHaveBeenCalledTimes(2);
  });
});
