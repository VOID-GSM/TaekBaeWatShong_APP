import { ApiError, withdrawCurrentUser } from '@taekbae/api';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import {
  initializeAdminAuthSession,
  loginAdmin,
  logoutAdmin,
  readAdminAccessToken,
  STAFF_ONLY_LOGIN_MESSAGE,
  withdrawAdmin,
} from '../auth';
import { useAdminAuthStore } from '../auth-store';

jest.mock('@taekbae/api', () => ({
  ...jest.requireActual<object>('@taekbae/api'),
  withdrawCurrentUser: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'taekbaewatshong-admin' } },
}));

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-linking', () => ({
  parse: jest.fn(),
}));

jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
}));

const constants = Constants as { expoConfig: { scheme?: string | string[] } | null };

const SESSION_KEY = 'taekbaewatshong.admin.auth.session';
const EXPIRES_AT_SECONDS = Math.floor(Date.now() / 1000) + 3600;

function createJwt(exp: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '7', exp })}.signature`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response()),
);

/** 백그라운드 작업(세션 사용자 갱신)이 끝날 때까지 마이크로태스크를 돌린다. */
async function waitForCondition(condition: () => boolean, attempts = 20): Promise<void> {
  for (let i = 0; i < attempts && !condition(); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(condition()).toBe(true);
}

function mockCallback(query: string): void {
  jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
    type: 'success',
    url: `taekbaewatshong-admin://oauth2/redirect?${query}`,
  });
}

describe('admin sign-up and login', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(Linking.parse).mockImplementation((url) => ({
      scheme: null,
      hostname: null,
      path: null,
      queryParams: Object.fromEntries(new URL(url).searchParams),
    }));
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test/';
    globalThis.fetch = fetchMock;
    constants.expoConfig = { scheme: 'taekbaewatshong-admin' };
    useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  afterEach(async () => {
    // 로그인한 테스트가 남긴 만료 타이머를 정리한다.
    await logoutAdmin();
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it.each([
    ['taekbaewatshong-admin-dev', 'taekbaewatshong-admin-dev'],
    [['taekbaewatshong-admin-preview', 'other'], 'taekbaewatshong-admin-preview'],
  ])('uses the variant scheme %j for the redirect URI', async (scheme, expected) => {
    constants.expoConfig = { scheme };
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'cancel' as WebBrowser.WebBrowserResultType,
    });

    await loginAdmin('datagsm');

    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      expect.any(String),
      `${expected}://oauth2/redirect`,
    );
  });

  it('warns and falls back to the production scheme when the config is unreadable', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    constants.expoConfig = null;
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'cancel' as WebBrowser.WebBrowserResultType,
    });

    await loginAdmin('datagsm');

    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      expect.any(String),
      'taekbaewatshong-admin://oauth2/redirect',
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('taekbaewatshong-admin'));
    warn.mockRestore();
  });

  it.each(['datagsm', 'google'] as const)(
    'opens the admin %s login and stores the ADMIN session',
    async (provider) => {
      const token = createJwt(EXPIRES_AT_SECONDS);
      const user = { id: 7, email: 'staff@example.test', name: '김선생', role: 'ADMIN' };
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(jsonResponse(user));

      await expect(loginAdmin(provider)).resolves.toBe(true);

      expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
        `https://api.example.test/auth/admin/login?provider=${provider}`,
        'taekbaewatshong-admin://oauth2/redirect',
      );
      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        'https://api.example.test/auth/token?code=one-time-code',
      );
      expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
        SESSION_KEY,
        JSON.stringify({ accessToken: token, expiresAt: EXPIRES_AT_SECONDS * 1000, user }),
      );
      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'authenticated', user });
    },
  );

  it('surfaces the backend rejection for an account that is not allowed as the app message', async () => {
    const appMessage =
      "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.";
    mockCallback(`error=${encodeURIComponent('관리자 계정이 아닙니다')}`);

    await expect(loginAdmin('datagsm')).rejects.toThrow(appMessage);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useAdminAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      error: appMessage,
    });
  });

  it.each([
    [
      '유효하지 않은 초대 코드입니다. 만료되었거나 사용 인원이 다 찬 코드일 수 있습니다.',
      '사용할 수 없는 초대 코드예요. 만료됐거나 인원이 다 찼을 수 있으니 새 코드를 받아 주세요.',
    ],
    [
      '초대 코드 형식이 올바르지 않습니다',
      '초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.',
    ],
    ['알 수 없는 서버 오류입니다.', '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'],
  ])('maps the login error %j into the store error', async (serverMessage, appMessage) => {
    mockCallback(`error=${encodeURIComponent(serverMessage)}`);

    await expect(loginAdmin('google', { inviteCode: 'K7Q2-M9XA' })).rejects.toThrow(appMessage);

    expect(useAdminAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      error: appMessage,
    });
  });

  it('maps the errorCode on the callback when the server message is unknown', async () => {
    mockCallback(`error=${encodeURIComponent('바뀐 서버 문구')}&errorCode=not_admin`);

    await expect(loginAdmin('google')).rejects.toThrow('관리자로 등록되지 않은 계정이에요');
  });

  it('sends the normalized invite code with the admin login', async () => {
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 7, email: 'admin@example.test', name: '관리자', role: 'ADMIN' }),
      );

    await expect(
      loginAdmin('datagsm', { inviteCode: '택배왔숑 관리자 초대 코드예요:  k7q2-m9xa ' }),
    ).resolves.toBe(true);

    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      'https://api.example.test/auth/admin/login?provider=datagsm&inviteCode=K7Q2M9XA',
      'taekbaewatshong-admin://oauth2/redirect',
    );
  });

  it.each(['', '  -  '])(
    'omits an invite code %j that is empty after normalizing',
    async (inviteCode) => {
      jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
        type: 'cancel' as WebBrowser.WebBrowserResultType,
      });

      await expect(loginAdmin('google', { inviteCode })).resolves.toBe(false);

      expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
        'https://api.example.test/auth/admin/login?provider=google',
        'taekbaewatshong-admin://oauth2/redirect',
      );
    },
  );

  it('rejects a non-admin account and never stores its session', async () => {
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 3, email: 's25048@gsm.hs.kr', name: '학생', role: 'STUDENT' }),
      );

    await expect(loginAdmin('datagsm')).rejects.toThrow('관리자 계정으로만');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it.each(['DRIVER', 'KIOSK', null])(
    '학생생활안전부가 아닌 관리자(%s)는 로그인을 막고 세션을 저장하지 않는다',
    async (adminType) => {
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
        .mockResolvedValueOnce(
          jsonResponse({
            id: 2,
            email: 'driver@example.test',
            name: '김기사',
            role: 'ADMIN',
            adminType,
          }),
        );

      await expect(loginAdmin('datagsm')).rejects.toThrow(STAFF_ONLY_LOGIN_MESSAGE);
      expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
      expect(useAdminAuthStore.getState()).toMatchObject({
        user: null,
        error: STAFF_ONLY_LOGIN_MESSAGE,
      });
    },
  );

  it('저장된 택배기사 세션은 복원하지 않고 지운다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'token',
        expiresAt: Date.now() + 60_000,
        user: {
          id: 2,
          email: 'driver@example.test',
          name: '김기사',
          role: 'ADMIN',
          adminType: 'DRIVER',
        },
      }),
    );

    await initializeAdminAuthSession();

    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
  });

  it('returns false when the user cancels', async () => {
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'cancel' as WebBrowser.WebBrowserResultType,
    });

    await expect(loginAdmin('google')).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the session when the stored session cannot be cleared', async () => {
    const token = createJwt(EXPIRES_AT_SECONDS);
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 7, email: 'driver@example.test', name: '택배기사', role: 'ADMIN' }),
      );
    await loginAdmin('google');
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Keychain is locked'));

    await expect(logoutAdmin()).rejects.toThrow('Keychain is locked');

    expect(useAdminAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      error: '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
    await expect(readAdminAccessToken()).resolves.toBe(token);
  });

  it('still signs out an expired session when it cannot be cleared', async () => {
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 7, email: 'driver@example.test', name: '택배기사', role: 'ADMIN' }),
      );
    await loginAdmin('google');
    const now = jest.spyOn(Date, 'now').mockReturnValue((EXPIRES_AT_SECONDS + 1) * 1000);
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Keychain is locked'));

    try {
      await expect(logoutAdmin()).resolves.toBeUndefined();
      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    } finally {
      now.mockRestore();
    }
  });

  it('clears the stored session on logout', async () => {
    useAdminAuthStore.setState({ status: 'authenticated' });

    await logoutAdmin();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
  });

  it('keeps the stored session when SecureStore cannot be read', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error('Keychain is locked'));

    await expect(initializeAdminAuthSession()).resolves.toBeUndefined();

    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', error: null });
  });

  it('discards a corrupted stored session without showing an error', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('{not json');

    await expect(initializeAdminAuthSession()).resolves.toBeUndefined();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', error: null });
  });

  it('signs out when the restored token expires', async () => {
    jest.useFakeTimers();
    try {
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
        JSON.stringify({
          accessToken: 'token',
          expiresAt: Date.now() + 60_000,
          user: { id: 1, email: 'admin@example.test', name: '홍길동', role: 'ADMIN' },
        }),
      );

      await initializeAdminAuthSession();
      expect(useAdminAuthStore.getState().status).toBe('authenticated');

      await jest.advanceTimersByTimeAsync(60_000);

      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    } finally {
      jest.useRealTimers();
    }
  });

  it('관리자 유형이 없는 예전 세션은 사용자 정보를 다시 받아 유형을 채운다', async () => {
    const stored = {
      accessToken: 'token',
      expiresAt: Date.now() + 60_000,
      user: { id: 1, email: 'driver@example.test', name: '김기사', role: 'ADMIN' },
    };
    const refreshedUser = { ...stored.user, adminType: 'STAFF' };
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(stored));
    fetchMock.mockResolvedValueOnce(jsonResponse(refreshedUser));

    await initializeAdminAuthSession();

    await waitForCondition(() => useAdminAuthStore.getState().user?.adminType === 'STAFF');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.example.test/api/users/me');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_KEY,
      JSON.stringify({ ...stored, user: refreshedUser }),
    );
    await logoutAdmin();
  });

  it('예전 세션을 다시 받아 보니 학생생활안전부가 아니면 로그아웃시킨다', async () => {
    const stored = {
      accessToken: 'token',
      expiresAt: Date.now() + 60_000,
      user: { id: 2, email: 'driver@example.test', name: '김기사', role: 'ADMIN' },
    };
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(stored));
    fetchMock.mockResolvedValueOnce(jsonResponse({ ...stored.user, adminType: 'DRIVER' }));

    await initializeAdminAuthSession();

    await waitForCondition(() => useAdminAuthStore.getState().status === 'unauthenticated');
    expect(useAdminAuthStore.getState().user).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
  });

  it('관리자 유형이 있는 세션은 사용자 정보를 다시 받지 않는다', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'token',
        expiresAt: Date.now() + 60_000,
        user: {
          id: 1,
          email: 'staff@example.test',
          name: '김선생',
          role: 'ADMIN',
          adminType: 'STAFF',
        },
      }),
    );

    await initializeAdminAuthSession();

    expect(useAdminAuthStore.getState().user?.adminType).toBe('STAFF');
    expect(fetchMock).not.toHaveBeenCalled();
    await logoutAdmin();
  });

  describe('readAdminAccessToken', () => {
    async function login(): Promise<string> {
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 7, email: 'driver@example.test', name: '택배기사', role: 'ADMIN' }),
        );
      await loginAdmin('google');
      return token;
    }

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('로그인한 세션의 토큰을 저장소를 다시 읽지 않고 돌려준다', async () => {
      const token = await login();
      jest.mocked(SecureStore.getItemAsync).mockClear();

      await expect(readAdminAccessToken()).resolves.toBe(token);
      expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
    });

    it('로그아웃하면 토큰을 돌려주지 않는다', async () => {
      await login();
      await logoutAdmin();

      await expect(readAdminAccessToken()).resolves.toBeNull();
    });

    it('만료된 세션이면 요청 전에 세션 만료 에러를 던진다', async () => {
      await login();
      jest.spyOn(Date, 'now').mockReturnValue((EXPIRES_AT_SECONDS + 1) * 1000);

      await expect(readAdminAccessToken()).rejects.toMatchObject({ status: 401 });
    });
  });

  describe('withdrawAdmin', () => {
    async function login(): Promise<string> {
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 7, email: 'driver@example.test', name: '택배기사', role: 'ADMIN' }),
        );
      await loginAdmin('google');
      return token;
    }

    it('계정을 지운 뒤 세션을 정리한다', async () => {
      await login();
      jest.mocked(withdrawCurrentUser).mockResolvedValue();

      await withdrawAdmin();

      expect(withdrawCurrentUser).toHaveBeenCalledTimes(1);
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
      await expect(readAdminAccessToken()).resolves.toBeNull();
    });

    it('서버가 거절하면(409 마지막 관리자) 세션을 그대로 둔다', async () => {
      const token = await login();
      const refusal = new ApiError(
        '마지막 관리자는 탈퇴할 수 없습니다. 다른 관리자를 먼저 등록해주세요.',
        409,
      );
      jest.mocked(withdrawCurrentUser).mockRejectedValue(refusal);

      await expect(withdrawAdmin()).rejects.toBe(refusal);

      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
      expect(useAdminAuthStore.getState().status).toBe('authenticated');
      await expect(readAdminAccessToken()).resolves.toBe(token);
    });

    it('404(겹친 요청으로 이미 탈퇴됨)는 탈퇴된 것으로 본다', async () => {
      await login();
      jest
        .mocked(withdrawCurrentUser)
        .mockRejectedValue(new ApiError('사용자를 찾을 수 없습니다.', 404));

      await expect(withdrawAdmin()).resolves.toBeUndefined();

      expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
    });

    it('저장된 세션을 지우지 못해도 로그아웃 상태로 보낸다', async () => {
      await login();
      jest.mocked(withdrawCurrentUser).mockResolvedValue();
      jest.mocked(SecureStore.deleteItemAsync).mockRejectedValue(new Error('locked'));

      await expect(withdrawAdmin()).resolves.toBeUndefined();

      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
      await expect(readAdminAccessToken()).resolves.toBeNull();
    });
  });
});
