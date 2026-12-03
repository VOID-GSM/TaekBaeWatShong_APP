import { deleteDeviceToken, registerDeviceToken } from '@taekbae/api';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { registerPushToken, UNREGISTER_TIMEOUT_MS, unregisterPushToken } from '../push-token';

jest.mock('@taekbae/api', () => ({
  ...jest.requireActual('@taekbae/api'),
  registerDeviceToken: jest.fn(),
  deleteDeviceToken: jest.fn(),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
}));

// 모듈 네임스페이스 객체는 테스트에서 바꿔도 코드 쪽에 반영되지 않아, getter 로 이 변수를 읽게 한다.
let mockIsDevice = true;
jest.mock('expo-device', () => ({
  get isDevice() {
    return mockIsDevice;
  },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'project-id' } } }, easConfig: null },
}));

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const TOKEN = 'ExponentPushToken[abc]';
const STORAGE_KEY = 'taekbaewatshong.admin.push.deviceToken';

function setPlatform(os: typeof Platform.OS) {
  jest.replaceProperty(Platform, 'OS', os);
}

function setIsDevice(value: boolean) {
  mockIsDevice = value;
}

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain } as Notifications.NotificationPermissionsStatus;
}

describe('registerPushToken', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    setPlatform('android');
    setIsDevice(true);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .mocked(Notifications.getExpoPushTokenAsync)
      .mockResolvedValue({ type: 'expo', data: TOKEN });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('권한이 있으면 Expo 토큰을 받아 서버에 등록하고 저장한다', async () => {
    await expect(registerPushToken()).resolves.toEqual({ status: 'registered', token: TOKEN });

    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-id' });
    expect(registerDeviceToken).toHaveBeenCalledWith({ deviceToken: TOKEN, platform: 'ANDROID' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(STORAGE_KEY, TOKEN);
  });

  it('Android 는 권한을 묻기 전에 알림 채널을 만든다', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue(permission(true));

    await registerPushToken();

    const [channelOrder] = jest.mocked(Notifications.setNotificationChannelAsync).mock
      .invocationCallOrder;
    const [requestOrder] = jest.mocked(Notifications.requestPermissionsAsync).mock
      .invocationCallOrder;
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'default',
      expect.objectContaining({ importance: 4 }),
    );
    expect(channelOrder).toBeLessThan(requestOrder ?? 0);
  });

  it('iOS 는 채널을 만들지 않고 IOS 로 등록한다', async () => {
    setPlatform('ios');

    await registerPushToken();

    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(registerDeviceToken).toHaveBeenCalledWith({ deviceToken: TOKEN, platform: 'IOS' });
  });

  it('권한을 거절하면 등록하지 않는다', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue(permission(false));

    await expect(registerPushToken()).resolves.toEqual({ status: 'denied' });

    expect(registerDeviceToken).not.toHaveBeenCalled();
  });

  it('다시 물을 수 없게 거절된 상태면 권한 창을 띄우지 않는다', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(false, false));

    await expect(registerPushToken()).resolves.toEqual({ status: 'denied' });

    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['웹', () => setPlatform('web')],
    ['시뮬레이터', () => setIsDevice(false)],
  ])('%s 에서는 아무것도 하지 않는다', async (_label, arrange) => {
    arrange();

    await expect(registerPushToken()).resolves.toEqual({ status: 'unsupported' });

    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(registerDeviceToken).not.toHaveBeenCalled();
  });

  it('서버에 보내기 전에 저장해 두고, 등록이 실패하면 에러를 던진다', async () => {
    jest.mocked(registerDeviceToken).mockRejectedValue(new Error('network'));

    await expect(registerPushToken()).rejects.toThrow('network');

    // 요청이 서버에 닿았는지 모르는 채 실패해도 로그아웃 때 지울 수 있게 남겨 둔다.
    const [storeOrder] = jest.mocked(SecureStore.setItemAsync).mock.invocationCallOrder;
    const [registerOrder] = jest.mocked(registerDeviceToken).mock.invocationCallOrder;
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(STORAGE_KEY, TOKEN);
    expect(storeOrder).toBeLessThan(registerOrder ?? 0);
  });
});

describe('unregisterPushToken', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test/';
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
    jest.useRealTimers();
  });

  it('저장값을 먼저 지운 뒤, 넘겨받은 액세스 토큰으로 서버에서 지운다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(TOKEN);

    await unregisterPushToken('expired-access-token');

    expect(deleteDeviceToken).toHaveBeenCalledWith(
      'https://api.example.test',
      'expired-access-token',
      TOKEN,
      expect.any(AbortSignal),
    );
    // 요청하는 사이 다시 로그인한 계정이 저장한 토큰을 뒤늦게 지우지 않도록 요청보다 먼저 지운다.
    const [clearOrder] = jest.mocked(SecureStore.deleteItemAsync).mock.invocationCallOrder;
    const [deleteOrder] = jest.mocked(deleteDeviceToken).mock.invocationCallOrder;
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEY);
    expect(clearOrder).toBeLessThan(deleteOrder ?? 0);
  });

  it('등록하는 중에 로그아웃하면 등록이 끝난 뒤에 지운다', async () => {
    setPlatform('android');
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .mocked(Notifications.getExpoPushTokenAsync)
      .mockResolvedValue({ type: 'expo', data: TOKEN });
    // 저장소를 실제처럼 동작하게 한다.
    let stored: string | null = null;
    jest.mocked(SecureStore.setItemAsync).mockImplementation(async (_key, value) => {
      stored = value;
    });
    jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => stored);
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
      stored = null;
    });
    let finishRegister: () => void = () => {};
    jest.mocked(registerDeviceToken).mockReturnValue(
      new Promise((resolve) => {
        finishRegister = () => resolve({ id: 1, platform: 'ANDROID', createdAt: null });
      }),
    );

    const registration = registerPushToken();
    const unregistration = unregisterPushToken('access-token');
    await Promise.resolve();
    await Promise.resolve();
    expect(deleteDeviceToken).not.toHaveBeenCalled();

    finishRegister();
    await registration;
    await unregistration;

    expect(deleteDeviceToken).toHaveBeenCalledWith(
      'https://api.example.test',
      'access-token',
      TOKEN,
      expect.any(AbortSignal),
    );
    expect(stored).toBeNull();
  });

  it('해제하는 중에 다시 로그인하면 해제가 끝난 뒤에 등록한다', async () => {
    setPlatform('android');
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .mocked(Notifications.getExpoPushTokenAsync)
      .mockResolvedValue({ type: 'expo', data: TOKEN });
    let stored: string | null = TOKEN;
    jest.mocked(SecureStore.setItemAsync).mockImplementation(async (_key, value) => {
      stored = value;
    });
    jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => stored);
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
      stored = null;
    });
    let finishDelete: () => void = () => {};
    jest.mocked(deleteDeviceToken).mockReturnValue(
      new Promise((resolve) => {
        finishDelete = () => resolve();
      }),
    );
    jest
      .mocked(registerDeviceToken)
      .mockResolvedValue({ id: 1, platform: 'ANDROID', createdAt: null });

    // 같은 계정으로 다시 로그인해도, 늦게 도착한 DELETE 가 새로 등록한 토큰을 지우지 않아야 한다.
    const unregistration = unregisterPushToken('old-access-token');
    const registration = registerPushToken();
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(deleteDeviceToken).toHaveBeenCalled();
    expect(registerDeviceToken).not.toHaveBeenCalled();

    finishDelete();
    await unregistration;
    await expect(registration).resolves.toEqual({ status: 'registered', token: TOKEN });

    const [deleteOrder] = jest.mocked(deleteDeviceToken).mock.invocationCallOrder;
    const [registerOrder] = jest.mocked(registerDeviceToken).mock.invocationCallOrder;
    expect(deleteOrder).toBeLessThan(registerOrder ?? 0);
    // 등록한 토큰이 저장돼 있어야 다음 로그아웃 때 지울 수 있다.
    expect(stored).toBe(TOKEN);
  });

  it('저장한 토큰이 없으면 요청하지 않는다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);

    await unregisterPushToken('access-token');

    expect(deleteDeviceToken).not.toHaveBeenCalled();
  });

  it('삭제 요청이 실패해도 저장값은 지운다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(TOKEN);
    jest.mocked(deleteDeviceToken).mockRejectedValue(new Error('500'));

    await expect(unregisterPushToken('access-token')).rejects.toThrow('500');

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(STORAGE_KEY);
  });

  it('응답이 오래 걸리면 요청을 끊는다', async () => {
    jest.useFakeTimers();
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(TOKEN);
    let signal: AbortSignal | undefined;
    jest.mocked(deleteDeviceToken).mockImplementation(
      (_baseUrl, _accessToken, _token, received) =>
        new Promise((_resolve, reject) => {
          signal = received;
          received?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const pending = unregisterPushToken('access-token');
    const settled = expect(pending).rejects.toThrow('aborted');
    await jest.advanceTimersByTimeAsync(UNREGISTER_TIMEOUT_MS);

    await settled;
    expect(signal?.aborted).toBe(true);
  });
});
