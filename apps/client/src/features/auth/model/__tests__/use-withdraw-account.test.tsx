import { configureApi } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError } from 'axios';
import type { PropsWithChildren } from 'react';

import { useAuthStore } from '../auth-store';
import { useWithdrawAccount, WITHDRAW_ERROR_MESSAGE } from '../use-withdraw-account';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(status: number, data: unknown = '') {
  adapter.mockImplementation(async (config) => {
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return wrapper;
}

const user = { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' } as const;

beforeEach(() => {
  adapter.mockReset();
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
  useAuthStore.setState({ status: 'authenticated', user, error: null });
});

describe('useWithdrawAccount', () => {
  it('DELETE /api/users/me 가 성공하면 true 이고 로그아웃 상태가 된다', async () => {
    respond(204);
    const { result, unmount } = await renderHook(() => useWithdrawAccount(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await expect(result.current.withdraw()).resolves.toBe(true);
    });

    const [config] = adapter.mock.calls[0] ?? [];
    expect(config?.method).toBe('delete');
    expect(config?.url).toBe('/api/users/me');
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    expect(result.current.error).toBeNull();
    await unmount();
  });

  it('탈퇴할 수 없으면 false 이고 서버 문구를 error 에 둔다', async () => {
    const message = '도착했지만 아직 찾아가지 않은 택배가 있습니다. 택배를 수령한 뒤 탈퇴해주세요.';
    respond(409, { message });
    const { result, unmount } = await renderHook(() => useWithdrawAccount(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await expect(result.current.withdraw()).resolves.toBe(false);
    });

    await waitFor(() => expect(result.current.error).toBe(message));
    expect(result.current.isWithdrawing).toBe(false);
    expect(useAuthStore.getState().status).toBe('authenticated');
    await unmount();
  });

  it('서버 문구 없이 실패하면 일반 문구를 error 에 둔다', async () => {
    respond(500);
    const { result, unmount } = await renderHook(() => useWithdrawAccount(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await expect(result.current.withdraw()).resolves.toBe(false);
    });

    await waitFor(() => expect(result.current.error).toBe(WITHDRAW_ERROR_MESSAGE));
    expect(useAuthStore.getState().status).toBe('authenticated');
    await unmount();
  });
});
