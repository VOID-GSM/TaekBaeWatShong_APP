import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Linking } from 'react-native';

import { registerPushTokenIfEnabled, usePushPreferenceStore } from '../push-preference';
import { isPushSupported, registerPushToken, unregisterPushToken } from '../push-token';
import {
  PUSH_DISABLE_ERROR_MESSAGE,
  PUSH_ENABLE_ERROR_MESSAGE,
  PUSH_SAVE_ERROR_MESSAGE,
  usePushPreference,
} from '../use-push-preference';

jest.mock('../push-token', () => ({
  isPushSupported: jest.fn(),
  registerPushToken: jest.fn(),
  unregisterPushToken: jest.fn(),
}));

jest.mock('expo-notifications', () => ({ getPermissionsAsync: jest.fn() }));

const mockStorage = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStorage.set(key, value)),
}));

const KEY = 'taekbaewatshong.push.enabled';
const TOKEN = 'ExponentPushToken[abc]';

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain } as Notifications.NotificationPermissionsStatus;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.clear();
  usePushPreferenceStore.setState({ enabled: true });
  jest.mocked(isPushSupported).mockReturnValue(true);
  jest.mocked(registerPushToken).mockResolvedValue({ status: 'registered', token: TOKEN });
  jest.mocked(unregisterPushToken).mockResolvedValue();
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
});

describe('registerPushTokenIfEnabled', () => {
  it('설정한 적이 없으면 등록한다', async () => {
    await expect(registerPushTokenIfEnabled()).resolves.toEqual({
      status: 'registered',
      token: TOKEN,
    });
  });

  it('알림을 꺼 두었으면 등록하지 않는다', async () => {
    mockStorage.set(KEY, 'false');

    await expect(registerPushTokenIfEnabled()).resolves.toEqual({ status: 'disabled' });
    expect(registerPushToken).not.toHaveBeenCalled();
    expect(usePushPreferenceStore.getState().enabled).toBe(false);
  });

  it('저장소를 읽지 못하면 켜진 것으로 보고 등록한다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('locked'));

    await expect(registerPushTokenIfEnabled()).resolves.toMatchObject({ status: 'registered' });
  });

  it('등록 실패는 그대로 던진다', async () => {
    jest.mocked(registerPushToken).mockRejectedValue(new Error('network'));

    await expect(registerPushTokenIfEnabled()).rejects.toThrow('network');
  });
});

describe('usePushPreference', () => {
  const getAccessToken = jest.fn<Promise<string | null>, []>();

  async function setup() {
    const hook = await renderHook(() => usePushPreference({ getAccessToken }));
    // 저장값 읽기·권한 확인이 끝날 때까지 기다린다.
    await waitFor(() => expect(Notifications.getPermissionsAsync).toHaveBeenCalled());
    return hook;
  }

  beforeEach(() => {
    getAccessToken.mockReset().mockResolvedValue('access-token');
  });

  it('저장값을 읽기 전에도 켜져 있고, 저장값을 읽어 반영한다', async () => {
    mockStorage.set(KEY, 'false');

    // 기본값(읽기 전)은 켜짐이다.
    expect(usePushPreferenceStore.getState().enabled).toBe(true);
    const { result } = await renderHook(() => usePushPreference({ getAccessToken }));

    await waitFor(() => expect(result.current.enabled).toBe(false));
  });

  it('끄면 저장값을 먼저 false 로 바꾸고 서버에서 토큰을 지운다', async () => {
    const { result } = await setup();

    await act(async () => result.current.setEnabled(false));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(result.current.enabled).toBe(false);
    expect(mockStorage.get(KEY)).toBe('false');
    expect(unregisterPushToken).toHaveBeenCalledWith('access-token');
    const [storeOrder] = jest.mocked(SecureStore.setItemAsync).mock.invocationCallOrder;
    const [unregisterOrder] = jest.mocked(unregisterPushToken).mock.invocationCallOrder;
    expect(storeOrder).toBeLessThan(unregisterOrder ?? 0);
    expect(result.current.error).toBeNull();
  });

  it('액세스 토큰이 없거나 만료됐으면 저장값만 바꾼다', async () => {
    getAccessToken.mockRejectedValue(new Error('expired'));
    const { result } = await setup();

    await act(async () => result.current.setEnabled(false));

    await waitFor(() => expect(result.current.isUpdating).toBe(false));
    expect(result.current.enabled).toBe(false);
    expect(unregisterPushToken).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it('끄기 요청이 실패해도 꺼진 상태로 두고 문구를 보여 준다', async () => {
    jest.mocked(unregisterPushToken).mockRejectedValue(new Error('500'));
    const { result } = await setup();

    await act(async () => result.current.setEnabled(false));

    await waitFor(() => expect(result.current.error).toBe(PUSH_DISABLE_ERROR_MESSAGE));
    expect(result.current.enabled).toBe(false);
    expect(mockStorage.get(KEY)).toBe('false');
  });

  it('끌 때 기기 저장이 실패하면 서버에 보내지 않고 켜진 상태로 되돌린다', async () => {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('locked'));
    const { result } = await setup();

    await act(async () => result.current.setEnabled(false));

    await waitFor(() => expect(result.current.error).toBe(PUSH_SAVE_ERROR_MESSAGE));
    expect(result.current.enabled).toBe(true);
    expect(unregisterPushToken).not.toHaveBeenCalled();
  });

  it('켜면 토큰을 등록한 뒤 저장값을 true 로 바꾼다', async () => {
    mockStorage.set(KEY, 'false');
    const { result } = await setup();
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.enabled).toBe(true));
    expect(registerPushToken).toHaveBeenCalledTimes(1);
    expect(mockStorage.get(KEY)).toBe('true');
    expect(result.current.permissionDenied).toBe(false);
  });

  it('켜다가 OS 권한을 거부하면 꺼진 상태로 두고 permissionDenied', async () => {
    mockStorage.set(KEY, 'false');
    jest.mocked(registerPushToken).mockResolvedValue({ status: 'denied' });
    const { result } = await setup();
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.permissionDenied).toBe(true));
    expect(result.current.enabled).toBe(false);
    expect(mockStorage.get(KEY)).toBe('false');
  });

  it('켜기 요청이 실패하면 꺼진 상태로 두고 문구를 보여 준다', async () => {
    mockStorage.set(KEY, 'false');
    jest.mocked(registerPushToken).mockRejectedValue(new Error('network'));
    const { result } = await setup();
    await waitFor(() => expect(result.current.enabled).toBe(false));

    await act(async () => result.current.setEnabled(true));

    await waitFor(() => expect(result.current.error).toBe(PUSH_ENABLE_ERROR_MESSAGE));
    expect(result.current.enabled).toBe(false);
  });

  it('진행 중에 다시 눌러도 요청이 겹치지 않는다', async () => {
    let finish: () => void = () => {};
    jest.mocked(unregisterPushToken).mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve();
      }),
    );
    const { result } = await setup();

    await act(async () => result.current.setEnabled(false));
    await waitFor(() => expect(unregisterPushToken).toHaveBeenCalled());
    await act(async () => result.current.setEnabled(true));
    expect(registerPushToken).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(result.current.isUpdating).toBe(false));
  });

  it('기기 설정에서 알림을 막아 두었으면 permissionDenied', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false, false));

    const { result } = await renderHook(() => usePushPreference({ getAccessToken }));

    await waitFor(() => expect(result.current.permissionDenied).toBe(true));
  });

  it('푸시를 받을 수 없는 기기면 unsupported 이고 바꿀 수 없다', async () => {
    jest.mocked(isPushSupported).mockReturnValue(false);
    const { result } = await renderHook(() => usePushPreference({ getAccessToken }));
    await waitFor(() => expect(SecureStore.getItemAsync).toHaveBeenCalled());

    expect(result.current.unsupported).toBe(true);
    await act(async () => result.current.setEnabled(false));
    expect(result.current.isUpdating).toBe(false);
    expect(unregisterPushToken).not.toHaveBeenCalled();
    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('시스템 설정을 연다', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const { result } = await setup();

    await act(async () => result.current.openSystemSettings());

    expect(openSettings).toHaveBeenCalled();
  });
});
