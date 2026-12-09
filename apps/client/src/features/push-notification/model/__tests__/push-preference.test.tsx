import { configureApi, notificationQueries } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import axios, { type AxiosAdapter, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as Notifications from 'expo-notifications';
import type { PropsWithChildren } from 'react';
import { Linking } from 'react-native';

import { isPushSupported, registerPushToken } from '../push-token';
import {
  PUSH_ENABLE_ERROR_MESSAGE,
  PUSH_LOAD_ERROR_MESSAGE,
  PUSH_SAVE_ERROR_MESSAGE,
  usePushPreference,
} from '../use-push-preference';

jest.mock('../push-token', () => ({
  isPushSupported: jest.fn(),
  registerPushToken: jest.fn(),
}));

jest.mock('expo-notifications', () => ({ getPermissionsAsync: jest.fn() }));

type Route = (config: InternalAxiosRequestConfig) => { status?: number; data: unknown };

// 네트워크 대신 axios adapter 를 바꿔 끼운다.
const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
// eslint-disable-next-line import/no-named-as-default-member
const realCreate = axios.create.bind(axios);
jest.spyOn(axios, 'create').mockImplementation((config) => realCreate({ ...config, adapter }));

/** 보낸 PATCH 본문 */
const patches: unknown[] = [];
function serve(routes: Record<string, Route>) {
  adapter.mockImplementation(async (config) => {
    const key = `${config.method?.toUpperCase()} ${config.url}`;
    if (key === 'PATCH /notification/settings') patches.push(JSON.parse(String(config.data)));
    const route = routes[key];
    const { status = 200, data } = route ? route(config) : { status: 404, data: {} };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) throw new AxiosError('error', undefined, config, undefined, response);
    return response;
  });
}

/** 서버 설정. GET 은 이 값을, PATCH 는 본문대로 바꾼 값을 돌려준다. */
function serveSetting(initial: boolean) {
  let pushEnabled = initial;
  serve({
    'GET /notification/settings': () => ({ data: { pushEnabled } }),
    'PATCH /notification/settings': (config) => {
      pushEnabled = (JSON.parse(String(config.data)) as { pushEnabled: boolean }).pushEnabled;
      return { data: { pushEnabled } };
    },
  });
}

const TOKEN = 'ExponentPushToken[abc]';

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain } as Notifications.NotificationPermissionsStatus;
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

async function setup(initial?: boolean) {
  if (initial !== undefined) serveSetting(initial);
  const { queryClient, wrapper } = createWrapper();
  const hook = await renderHook(() => usePushPreference(), { wrapper });
  return { ...hook, queryClient };
}

beforeEach(() => {
  jest.clearAllMocks();
  adapter.mockReset();
  patches.length = 0;
  configureApi({ baseURL: 'https://api.test', getAccessToken: async () => 'token' });
  jest.mocked(isPushSupported).mockReturnValue(true);
  jest.mocked(registerPushToken).mockResolvedValue({ status: 'registered', token: TOKEN });
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
});

describe('usePushPreference', () => {
  it('조회 중에는 켜짐·isLoading 이고, 서버 값을 받아 반영한다', async () => {
    // 응답이 렌더(act) 안에서 끝나 버리면 조회 중 상태를 볼 수 없으므로, GET 을 붙잡아 두었다가 푼다.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    serveSetting(false);
    const respond = adapter.getMockImplementation();
    adapter.mockImplementation(async (config) => {
      await gate;
      return respond!(config);
    });
    const { result, unmount } = await setup();

    expect(result.current.enabled).toBe(true);
    expect(result.current.isLoading).toBe(true);
    await act(async () => release());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.enabled).toBe(false);
    expect(result.current.error).toBeNull();
    await unmount();
  });

  it('조회에 실패하면 문구를 보여 주고 기본값(켜짐)으로 둔다', async () => {
    serve({ 'GET /notification/settings': () => ({ status: 500, data: {} }) });
    const { result, unmount } = await setup();

    await waitFor(() => expect(result.current.error).toBe(PUSH_LOAD_ERROR_MESSAGE));
    expect(result.current.enabled).toBe(true);
    expect(result.current.isLoading).toBe(false);
    await unmount();
  });

  it('끄면 서버 설정만 false 로 바꾸고 토큰은 건드리지 않는다', async () => {
    const { result, unmount } = await setup(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => result.current.setEnabled(false));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(patches).toEqual([{ pushEnabled: false }]);
    expect(result.current.enabled).toBe(false);
    expect(registerPushToken).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
    await unmount();
  });

  it('바꾸는 즉시 스위치가 움직이고, 실패하면 되돌리고 문구를 보여 준다', async () => {
    let fail: () => void = () => {};
    serve({
      'GET /notification/settings': () => ({ data: { pushEnabled: true } }),
    });
    const { result, unmount } = await setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    adapter.mockImplementationOnce(
      (config) =>
        new Promise((_resolve, reject) => {
          fail = () =>
            reject(
              new AxiosError('error', undefined, config, undefined, {
                data: {},
                status: 500,
                statusText: '',
                headers: {},
                config,
              }),
            );
        }),
    );

    await act(async () => result.current.setEnabled(false));
    await waitFor(() => expect(result.current.enabled).toBe(false));
    expect(result.current.isUpdating).toBe(true);

    await act(async () => fail());

    await waitFor(() => expect(result.current.error).toBe(PUSH_SAVE_ERROR_MESSAGE));
    expect(result.current.enabled).toBe(true);
    expect(result.current.isUpdating).toBe(false);
    await unmount();
  });

  it('서버가 사유를 주면 그 문구를 보여 준다(409)', async () => {
    serve({
      'GET /notification/settings': () => ({ data: { pushEnabled: true } }),
      'PATCH /notification/settings': () => ({
        status: 409,
        data: { message: '알림 설정을 저장하는 중입니다. 다시 시도해주세요.' },
      }),
    });
    const { result, unmount } = await setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => result.current.setEnabled(false));

    await waitFor(() =>
      expect(result.current.error).toBe('알림 설정을 저장하는 중입니다. 다시 시도해주세요.'),
    );
    expect(result.current.enabled).toBe(true);
    await unmount();
  });

  it('켜면 토큰을 등록한 뒤 서버 설정을 true 로 바꾼다', async () => {
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(registerPushToken).toHaveBeenCalledTimes(1);
    expect(patches).toEqual([{ pushEnabled: true }]);
    expect(result.current.enabled).toBe(true);
    expect(result.current.permissionDenied).toBe(false);
    await unmount();
  });

  it('켜다가 OS 권한을 거부하면 서버 설정은 그대로 두고 permissionDenied', async () => {
    jest.mocked(registerPushToken).mockResolvedValue({ status: 'denied' });
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.permissionDenied).toBe(true));
    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(patches).toEqual([]);
    expect(result.current.enabled).toBe(false);
    expect(result.current.error).toBeNull();
    await unmount();
  });

  it('토큰 등록이 실패하면 서버 설정은 그대로 두고 문구를 보여 준다', async () => {
    jest.mocked(registerPushToken).mockRejectedValue(new Error('network'));
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.error).toBe(PUSH_ENABLE_ERROR_MESSAGE));
    expect(patches).toEqual([]);
    expect(result.current.enabled).toBe(false);
    await unmount();
  });

  it('등록 결과가 unsupported 면 unsupported 로 바꾸고 서버 설정은 바꾼다', async () => {
    jest.mocked(registerPushToken).mockResolvedValue({ status: 'unsupported' });
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(result.current.unsupported).toBe(true);
    expect(patches).toEqual([{ pushEnabled: true }]);
    await unmount();
  });

  it('푸시를 받을 수 없는 기기는 토큰 등록 없이 서버 설정만 바꾼다', async () => {
    jest.mocked(isPushSupported).mockReturnValue(false);
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.unsupported).toBe(true);

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(registerPushToken).not.toHaveBeenCalled();
    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(patches).toEqual([{ pushEnabled: true }]);
    expect(result.current.enabled).toBe(true);
    await unmount();
  });

  it('진행 중에 다시 눌러도 요청이 겹치지 않는다', async () => {
    let finish: () => void = () => {};
    jest.mocked(registerPushToken).mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ status: 'registered', token: TOKEN });
      }),
    );
    const { result, unmount } = await setup(false);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => result.current.setEnabled(true));
    await act(async () => result.current.setEnabled(false));
    expect(result.current.isUpdating).toBe(true);

    await act(async () => finish());
    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(patches).toEqual([{ pushEnabled: true }]);
    await unmount();
  });

  it('받아 둔 설정이 있으면 조회 전에도 그 값을 보여 준다', async () => {
    serveSetting(false);
    const { queryClient, wrapper } = createWrapper();
    queryClient.setQueryData(notificationQueries.settings().queryKey, { pushEnabled: false });

    const { result, unmount } = await renderHook(() => usePushPreference(), { wrapper });

    expect(result.current.enabled).toBe(false);
    expect(result.current.isLoading).toBe(false);
    await unmount();
  });

  it('기기 설정에서 알림을 막아 두었으면 permissionDenied', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false, false));

    const { result, unmount } = await setup(true);

    await waitFor(() => expect(result.current.permissionDenied).toBe(true));
    await unmount();
  });

  it('시스템 설정을 연다', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const { result, unmount } = await setup(true);

    await act(async () => result.current.openSystemSettings());

    expect(openSettings).toHaveBeenCalled();
    await unmount();
  });
});
