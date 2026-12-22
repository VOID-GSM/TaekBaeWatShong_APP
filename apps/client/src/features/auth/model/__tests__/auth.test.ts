import { ApiError, withdrawCurrentUser } from '@taekbae/api';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import {
  getAppAccessToken,
  initializeAuthSession,
  loginWithDataGsm,
  logout,
  readAppAccessToken,
  setLogoutCleanup,
  withdraw,
} from '../auth';
import { useAuthStore } from '../auth-store';
import { DEFAULT_LOGIN_ERROR_MESSAGE } from '../login-error';

jest.mock('@taekbae/api', () => ({
  ...jest.requireActual<object>('@taekbae/api'),
  withdrawCurrentUser: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'taekbaewatshong' } },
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

const SESSION_KEY = 'taekbaewatshong.auth.session';
const EXPIRES_AT_SECONDS = Math.floor(Date.now() / 1000) + 3600;

function createJwt(exp: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '1', exp })}.signature`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response()),
);

function mockCallback(query: string): void {
  jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
    type: 'success',
    url: `taekbaewatshong://oauth2/redirect?${query}`,
  });
}

describe('client DataGSM login', () => {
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
    constants.expoConfig = { scheme: 'taekbaewatshong' };
    useAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  afterEach(async () => {
    // 로그인한 테스트가 남긴 만료 타이머를 정리한다.
    await logout();
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it.each(['STUDENT', 'TEACHER'] as const)('logs in a %s account', async (role) => {
    const token = createJwt(EXPIRES_AT_SECONDS);
    const user = { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role };
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token }))
      .mockResolvedValueOnce(jsonResponse(user));

    await expect(loginWithDataGsm()).resolves.toBe(true);

    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      'https://api.example.test/auth/login?provider=datagsm',
      'taekbaewatshong://oauth2/redirect',
    );
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/auth/token?code=one-time-code',
    );
    expect(fetchMock.mock.calls[1]).toEqual([
      'https://api.example.test/api/users/me',
      { headers: { Authorization: `Bearer ${token}` } },
    ]);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_KEY,
      JSON.stringify({ accessToken: token, expiresAt: EXPIRES_AT_SECONDS * 1000, user }),
    );
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user });
  });

  it.each([
    ['taekbaewatshong-dev', 'taekbaewatshong-dev'],
    [['taekbaewatshong-preview', 'other'], 'taekbaewatshong-preview'],
  ])('uses the variant scheme %j for the redirect URI', async (scheme, expected) => {
    constants.expoConfig = { scheme };
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'cancel' as WebBrowser.WebBrowserResultType,
    });

    await loginWithDataGsm();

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

    await loginWithDataGsm();

    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
      expect.any(String),
      'taekbaewatshong://oauth2/redirect',
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('taekbaewatshong'));
    warn.mockRestore();
  });

  it('returns false without touching the session when the user cancels', async () => {
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'cancel' as WebBrowser.WebBrowserResultType,
    });

    await expect(loginWithDataGsm()).resolves.toBe(false);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('maps the errorCode the backend puts on the callback into an app message', async () => {
    const message = 'DataGSM 계정 상태(INACTIVE)로는 로그인할 수 없습니다';
    mockCallback(`error=${encodeURIComponent(message)}&errorCode=inactive_account`);

    await expect(loginWithDataGsm()).rejects.toThrow('로그인할 수 없는 상태의 DataGSM 계정이에요');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      error: expect.stringContaining('로그인할 수 없는 상태의 DataGSM 계정이에요'),
    });
  });

  it('never shows a raw backend message from the callback', async () => {
    const internal = '[invalid_token_response] I/O error on POST request for "https://internal"';
    mockCallback(`error=${encodeURIComponent(internal)}`);

    await expect(loginWithDataGsm()).rejects.toThrow(DEFAULT_LOGIN_ERROR_MESSAGE);
    expect(useAuthStore.getState().error).toBe(DEFAULT_LOGIN_ERROR_MESSAGE);
  });

  it('rejects an ADMIN account and never stores its session', async () => {
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 9, email: 'driver@example.test', name: '기사', role: 'ADMIN' }),
      );

    await expect(loginWithDataGsm()).rejects.toThrow('학생·선생님 계정으로만');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('drops an expired stored session', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' },
      }),
    );

    await expect(getAppAccessToken()).resolves.toBeNull();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('keeps the session when the stored session cannot be cleared', async () => {
    const token = createJwt(EXPIRES_AT_SECONDS);
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
      );
    await loginWithDataGsm();
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Keychain is locked'));

    await expect(logout()).rejects.toThrow('Keychain is locked');

    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      error: '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
    await expect(readAppAccessToken()).resolves.toBe(token);
  });

  it('still signs out an expired session when it cannot be cleared', async () => {
    mockCallback('code=one-time-code');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(EXPIRES_AT_SECONDS) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
      );
    await loginWithDataGsm();
    const now = jest.spyOn(Date, 'now').mockReturnValue((EXPIRES_AT_SECONDS + 1) * 1000);
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Keychain is locked'));

    try {
      await expect(logout()).resolves.toBeUndefined();
      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    } finally {
      now.mockRestore();
    }
  });

  it('clears the stored session on logout', async () => {
    useAuthStore.setState({ status: 'authenticated' });

    await logout();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
  });

  it('keeps the stored session when SecureStore cannot be read', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error('Keychain is locked'));

    await expect(initializeAuthSession()).resolves.toBeUndefined();

    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', error: null });
  });

  it('discards a corrupted stored session without showing an error', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('{not json');

    await expect(initializeAuthSession()).resolves.toBeUndefined();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', error: null });
  });

  it('signs out when the restored token expires', async () => {
    jest.useFakeTimers();
    try {
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
        JSON.stringify({
          accessToken: 'token',
          expiresAt: Date.now() + 60_000,
          user: { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' },
        }),
      );

      await initializeAuthSession();
      expect(useAuthStore.getState().status).toBe('authenticated');

      await jest.advanceTimersByTimeAsync(60_000);

      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    } finally {
      jest.useRealTimers();
    }
  });

  describe('readAppAccessToken', () => {
    async function login(): Promise<string> {
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
        );
      await loginWithDataGsm();
      return token;
    }

    it('reads the token from memory without touching SecureStore', async () => {
      const token = await login();

      await expect(readAppAccessToken()).resolves.toBe(token);
      expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
    });

    it('throws a session expired error once the token has expired', async () => {
      await login();
      jest.spyOn(Date, 'now').mockReturnValue(EXPIRES_AT_SECONDS * 1000 + 1);

      await expect(readAppAccessToken()).rejects.toMatchObject({ status: 401 });
      jest.mocked(Date.now).mockRestore();
    });

    it('returns null after logout', async () => {
      await login();
      await logout();

      await expect(readAppAccessToken()).resolves.toBeNull();
    });
  });

  describe('logout cleanup', () => {
    afterEach(() => {
      setLogoutCleanup(null);
    });

    it('clears the session without waiting, then starts the cleanup with the access token', async () => {
      const order: string[] = [];
      // 끝나지 않는 정리 작업 — 로그아웃이 기다리면 이 테스트가 시간 초과로 실패한다.
      const cleanup = jest.fn(() => {
        order.push('cleanup');
        return new Promise<void>(() => {});
      });
      jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
        order.push('clear');
      });
      setLogoutCleanup(cleanup);
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
        );
      await loginWithDataGsm();

      await logout();

      expect(cleanup).toHaveBeenCalledWith(token);
      expect(order).toEqual(['clear', 'cleanup']);
      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    });

    it('runs the cleanup when the expiry timer signs the user out', async () => {
      jest.useFakeTimers();
      try {
        const cleanup = jest.fn(async () => {});
        setLogoutCleanup(cleanup);
        jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
          JSON.stringify({
            accessToken: 'token',
            expiresAt: Date.now() + 60_000,
            user: { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' },
          }),
        );
        await initializeAuthSession();

        await jest.advanceTimersByTimeAsync(60_000);

        expect(cleanup).toHaveBeenCalledWith('token');
        expect(useAuthStore.getState().status).toBe('unauthenticated');
      } finally {
        jest.useRealTimers();
      }
    });

    it('passes an expired access token too — logout after a 401 is the common case', async () => {
      const cleanup = jest.fn(async () => {});
      setLogoutCleanup(cleanup);
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
        );
      await loginWithDataGsm();
      jest.spyOn(Date, 'now').mockReturnValue(EXPIRES_AT_SECONDS * 1000 + 1);

      await logout();

      expect(cleanup).toHaveBeenCalledWith(token);
      jest.mocked(Date.now).mockRestore();
    });

    it('still logs out when the cleanup fails', async () => {
      setLogoutCleanup(jest.fn(async () => Promise.reject(new Error('network'))));
      useAuthStore.setState({ status: 'authenticated' });
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
        );
      await loginWithDataGsm();

      await expect(logout()).resolves.toBeUndefined();

      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    });

    it('starts the cleanup without delaying app start when an expired session is dropped', async () => {
      const cleanup = jest.fn(() => new Promise<void>(() => {}));
      setLogoutCleanup(cleanup);
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
        JSON.stringify({
          accessToken: 'expired',
          expiresAt: Date.now() - 1000,
          user: { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' },
        }),
      );

      await expect(getAppAccessToken()).resolves.toBeNull();

      expect(cleanup).toHaveBeenCalledWith('expired');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    });

    it('skips the cleanup when nobody is logged in', async () => {
      const cleanup = jest.fn(async () => {});
      setLogoutCleanup(cleanup);

      await logout();

      expect(cleanup).not.toHaveBeenCalled();
    });
  });

  describe('withdraw', () => {
    async function login(): Promise<string> {
      const token = createJwt(EXPIRES_AT_SECONDS);
      mockCallback('code=one-time-code');
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token }))
        .mockResolvedValueOnce(
          jsonResponse({ id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' }),
        );
      await loginWithDataGsm();
      return token;
    }

    afterEach(() => {
      setLogoutCleanup(null);
    });

    it('deletes the account, then clears the session without the logout cleanup', async () => {
      const cleanup = jest.fn(async () => {});
      setLogoutCleanup(cleanup);
      await login();
      jest.mocked(withdrawCurrentUser).mockResolvedValue();

      await withdraw();

      expect(withdrawCurrentUser).toHaveBeenCalledTimes(1);
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
      await expect(readAppAccessToken()).resolves.toBeNull();
      // 서버가 탈퇴하면서 기기 토큰을 이미 지웠다 — 401 이 날 요청을 보내지 않는다.
      expect(cleanup).not.toHaveBeenCalled();
    });

    it('keeps the session when the server refuses (409)', async () => {
      const token = await login();
      const refusal = new ApiError(
        '도착했지만 아직 찾아가지 않은 택배가 있습니다. 택배를 수령한 뒤 탈퇴해주세요.',
        409,
      );
      jest.mocked(withdrawCurrentUser).mockRejectedValue(refusal);

      await expect(withdraw()).rejects.toBe(refusal);

      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
      expect(useAuthStore.getState().status).toBe('authenticated');
      await expect(readAppAccessToken()).resolves.toBe(token);
    });

    it('treats 404 (already withdrawn by an overlapping request) as done', async () => {
      await login();
      jest
        .mocked(withdrawCurrentUser)
        .mockRejectedValue(new ApiError('사용자를 찾을 수 없습니다.', 404));

      await expect(withdraw()).resolves.toBeUndefined();

      expect(useAuthStore.getState().status).toBe('unauthenticated');
    });

    it('still signs out when the stored session cannot be cleared', async () => {
      await login();
      jest.mocked(withdrawCurrentUser).mockResolvedValue();
      jest.mocked(SecureStore.deleteItemAsync).mockRejectedValue(new Error('locked'));

      await expect(withdraw()).resolves.toBeUndefined();

      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
      await expect(readAppAccessToken()).resolves.toBeNull();
    });
  });
});
