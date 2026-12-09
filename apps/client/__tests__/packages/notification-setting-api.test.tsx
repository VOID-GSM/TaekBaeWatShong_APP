import {
  ApiError,
  configureApi,
  fetchNotificationSetting,
  notificationKeys,
  notificationQueries,
  updateNotificationSetting,
  useUpdateNotificationSettingMutation,
  withdrawCurrentUser,
} from '@taekbae/api';
import type { NotificationSetting } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { PropsWithChildren } from 'react';

// packages/api 에 jest 가 아직 없어 앱에서 공개 API 로 검증한다.
// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

function respond(status: number, data: unknown) {
  adapter.mockImplementationOnce(async (config: InternalAxiosRequestConfig) => {
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

function lastConfig(): InternalAxiosRequestConfig | undefined {
  return adapter.mock.calls.at(-1)?.[0];
}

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
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
});

describe('notification settings', () => {
  it('쿼리 키는 notification 아래 settings', () => {
    expect(notificationKeys.settings()).toEqual(['notification', 'settings']);
    expect(notificationQueries.settings().queryKey).toEqual(notificationKeys.settings());
  });

  it('GET /notification/settings 응답을 파싱한다', async () => {
    respond(200, { pushEnabled: false });
    await expect(fetchNotificationSetting()).resolves.toEqual({ pushEnabled: false });
    expect(lastConfig()?.method).toBe('get');
    expect(lastConfig()?.url).toBe('/notification/settings');
  });

  it('응답 형식이 다르면 ApiError', async () => {
    respond(200, { pushEnabled: 'yes' });
    await expect(fetchNotificationSetting()).rejects.toBeInstanceOf(ApiError);
  });

  it('PATCH /notification/settings 에 pushEnabled 를 보낸다', async () => {
    respond(200, { pushEnabled: true });
    await expect(updateNotificationSetting({ pushEnabled: true })).resolves.toEqual({
      pushEnabled: true,
    });
    expect(lastConfig()?.method).toBe('patch');
    expect(lastConfig()?.url).toBe('/notification/settings');
    expect(JSON.parse(String(lastConfig()?.data))).toEqual({ pushEnabled: true });
  });

  describe('useUpdateNotificationSettingMutation', () => {
    const key = notificationKeys.settings();

    it('요청 중에 캐시를 먼저 바꾸고, 성공하면 응답으로 맞춘다', async () => {
      let finish: () => void = () => {};
      adapter.mockImplementationOnce(
        (config) =>
          new Promise((resolve) => {
            finish = () =>
              resolve({
                data: { pushEnabled: false },
                status: 200,
                statusText: '',
                headers: {},
                config,
              });
          }),
      );
      const { queryClient, wrapper } = createWrapper();
      queryClient.setQueryData<NotificationSetting>(key, { pushEnabled: true });
      const { result, unmount } = await renderHook(() => useUpdateNotificationSettingMutation(), {
        wrapper,
      });

      await act(async () => result.current.mutate(false));
      await waitFor(() => expect(queryClient.getQueryData(key)).toEqual({ pushEnabled: false }));
      // 캐시는 onMutate 에서 바로 바뀌지만 isPending 은 notifyManager 가 묶어 늦게 알리므로 기다린다.
      await waitFor(() => expect(result.current.isPending).toBe(true));

      await act(async () => finish());
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(queryClient.getQueryData(key)).toEqual({ pushEnabled: false });
      await unmount();
    });

    it('실패하면 이전 값으로 되돌린다', async () => {
      respond(409, { message: '알림 설정을 저장하는 중입니다. 다시 시도해주세요.' });
      const { queryClient, wrapper } = createWrapper();
      queryClient.setQueryData<NotificationSetting>(key, { pushEnabled: true });
      const { result, unmount } = await renderHook(() => useUpdateNotificationSettingMutation(), {
        wrapper,
      });

      await act(async () => {
        await expect(result.current.mutateAsync(false)).rejects.toMatchObject({ status: 409 });
      });

      expect(queryClient.getQueryData(key)).toEqual({ pushEnabled: true });
      await unmount();
    });
  });
});

describe('withdrawCurrentUser', () => {
  it('DELETE /api/users/me 를 보내고 204 면 끝난다', async () => {
    respond(204, '');
    await expect(withdrawCurrentUser()).resolves.toBeUndefined();
    expect(lastConfig()?.method).toBe('delete');
    expect(lastConfig()?.url).toBe('/api/users/me');
  });

  it('탈퇴할 수 없으면(409) 서버 문구를 담은 ApiError', async () => {
    const message = '초대 코드를 발급하는 첫 관리자 계정은 탈퇴할 수 없습니다.';
    respond(409, { message });
    await expect(withdrawCurrentUser()).rejects.toMatchObject({ status: 409, message });
  });
});
