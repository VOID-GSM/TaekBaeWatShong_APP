import { ApiError } from '@taekbae/api';
import * as SecureStore from 'expo-secure-store';

import {
  initializeAuthSession,
  loginWithEmail,
  logout,
  readAppAccessToken,
  REFRESH_MARGIN_MS,
  refreshAppAccessToken,
  SignUpCompletedError,
  signUpWithEmail,
} from '../auth';
import { useAuthStore } from '../auth-store';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'taekbaewatshong' } },
}));

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-linking', () => ({ parse: jest.fn() }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));

const SESSION_KEY = 'taekbaewatshong.auth.session';
const API = 'https://api.example.test';
const USER = { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' as const };
const REFRESH_TOKEN = 'r'.repeat(43);
const ROTATED_REFRESH_TOKEN = 'n'.repeat(43);

function createJwt(expMs: number, iatMs?: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const claims = {
    sub: '1',
    exp: Math.floor(expMs / 1000),
    ...(iatMs === undefined ? {} : { iat: Math.floor(iatMs / 1000) }),
  };
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.sig`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response(null, { status: 204 })),
);

async function waitForCall(path: string): Promise<void> {
  for (let i = 0; i < 10 && !calledPaths().includes(path); i += 1) {
    await Promise.resolve();
  }
  expect(calledPaths()).toContain(path);
}

function calledPaths(): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input).replace(API, ''));
}

function bodyOf(path: string): unknown {
  const call = fetchMock.mock.calls.find(([input]) => String(input) === `${API}${path}`);
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined;
}

/** 1시간짜리 토큰으로 이메일 로그인한다. */
async function loginWithFreshToken(expiresAt = Date.now() + 3_600_000): Promise<string> {
  const token = createJwt(expiresAt);
  fetchMock
    .mockResolvedValueOnce(jsonResponse({ token, refreshToken: REFRESH_TOKEN }))
    .mockResolvedValueOnce(jsonResponse(USER));
  await loginWithEmail(USER.email, 'password1234');
  fetchMock.mockClear();
  return token;
}

describe('email login and refresh token', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    fetchMock.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
    process.env.EXPO_PUBLIC_API_URL = `${API}/`;
    globalThis.fetch = fetchMock;
    useAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await logout();
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it('logs in with email and stores the refresh token with the session', async () => {
    const expiresAt = Date.now() + 3_600_000;
    const token = createJwt(expiresAt);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token, refreshToken: REFRESH_TOKEN }))
      .mockResolvedValueOnce(jsonResponse(USER));

    await loginWithEmail(USER.email, 'password1234');

    expect(calledPaths()).toEqual(['/auth/email/login', '/api/users/me']);
    expect(bodyOf('/auth/email/login')).toEqual({ email: USER.email, password: 'password1234' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_KEY,
      JSON.stringify({
        accessToken: token,
        expiresAt: Math.floor(expiresAt / 1000) * 1000,
        user: USER,
        refreshToken: REFRESH_TOKEN,
      }),
    );
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: USER });
  });

  it('shows a login error without touching the session', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 401));

    await expect(loginWithEmail(USER.email, 'wrong-password')).rejects.toThrow(
      '이메일 또는 비밀번호가 올바르지 않습니다',
    );

    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('rejects an ADMIN account from the user app', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ token: createJwt(Date.now() + 3_600_000), refreshToken: REFRESH_TOKEN }),
      )
      .mockResolvedValueOnce(jsonResponse({ ...USER, role: 'ADMIN' }));

    await expect(loginWithEmail(USER.email, 'password1234')).rejects.toThrow(
      '학생·선생님 계정으로만 로그인할 수 있습니다.',
    );
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('signs up a teacher without a student number and logs in', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ token: createJwt(Date.now() + 3_600_000), refreshToken: REFRESH_TOKEN }),
      )
      .mockResolvedValueOnce(jsonResponse({ ...USER, role: 'TEACHER' }));

    await signUpWithEmail({
      email: USER.email,
      password: 'password1234',
      name: '선생님',
      role: 'TEACHER',
      verificationToken: 'sign-up-token',
    });

    expect(bodyOf('/auth/email/signup')).toEqual({
      email: USER.email,
      password: 'password1234',
      name: '선생님',
      role: 'TEACHER',
      verificationToken: 'sign-up-token',
    });
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('tells the user to log in when the session cannot be created after signing up', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ token: createJwt(Date.now() + 3_600_000), refreshToken: REFRESH_TOKEN }),
      )
      .mockResolvedValueOnce(jsonResponse({ message: '서버 오류' }, 500));

    const error = await signUpWithEmail({
      email: USER.email,
      password: 'password1234',
      name: '선생님',
      role: 'TEACHER',
      verificationToken: 'sign-up-token',
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SignUpCompletedError);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    // 쓰지 못한 refresh token 은 서버에서 폐기한다.
    await waitForCall('/auth/logout');
    expect(bodyOf('/auth/logout')).toEqual({ refreshToken: REFRESH_TOKEN });
  });

  it('uses the current token while it is not close to expiry', async () => {
    const token = await loginWithFreshToken();

    await expect(readAppAccessToken()).resolves.toBe(token);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes once near expiry, even for concurrent requests, and stores the rotated token', async () => {
    const loggedInAt = Date.now();
    await loginWithFreshToken(loggedInAt + 3_600_000);
    jest.spyOn(Date, 'now').mockReturnValue(loggedInAt + 3_600_000 - REFRESH_MARGIN_MS + 1);
    const nextExpiry = loggedInAt + 7_200_000;
    const nextToken = createJwt(nextExpiry);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: nextToken, refreshToken: ROTATED_REFRESH_TOKEN }),
    );

    const tokens = await Promise.all([readAppAccessToken(), readAppAccessToken()]);

    expect(tokens).toEqual([nextToken, nextToken]);
    expect(calledPaths()).toEqual(['/auth/refresh']);
    expect(bodyOf('/auth/refresh')).toEqual({ refreshToken: REFRESH_TOKEN });
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      SESSION_KEY,
      JSON.stringify({
        accessToken: nextToken,
        expiresAt: Math.floor(nextExpiry / 1000) * 1000,
        user: USER,
        refreshToken: ROTATED_REFRESH_TOKEN,
      }),
    );
  });

  it('measures the token lifetime with the device clock when it is ahead of the server', async () => {
    // 서버 시계로 1시간짜리 토큰인데, 기기 시계가 2시간 빨라 exp 가 이미 지난 것처럼 보인다.
    const serverNow = Date.now() - 2 * 3_600_000;
    const token = createJwt(serverNow + 3_600_000, serverNow);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token, refreshToken: REFRESH_TOKEN }))
      .mockResolvedValueOnce(jsonResponse(USER));
    await loginWithEmail(USER.email, 'password1234');
    fetchMock.mockClear();

    await expect(readAppAccessToken()).resolves.toBe(token);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries a failed background refresh after 5 seconds first, then backs off', async () => {
    // exp 는 초 단위라, 시각을 초에 맞춰야 타이머가 정확히 계산한 때 울린다.
    jest.useFakeTimers({ now: Math.ceil(Date.now() / 1000) * 1000 });
    try {
      const loggedInAt = Date.now();
      await loginWithFreshToken(loggedInAt + REFRESH_MARGIN_MS + 10_000);
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));
      const refreshCalls = () => calledPaths().filter((path) => path === '/auth/refresh').length;

      await jest.advanceTimersByTimeAsync(10_000);
      expect(refreshCalls()).toBe(1);

      await jest.advanceTimersByTimeAsync(4_999);
      expect(refreshCalls()).toBe(1);
      await jest.advanceTimersByTimeAsync(1);
      expect(refreshCalls()).toBe(2);

      // 두 번째 실패 뒤에는 15초를 기다린다.
      await jest.advanceTimersByTimeAsync(14_999);
      expect(refreshCalls()).toBe(2);
      await jest.advanceTimersByTimeAsync(1);
      expect(refreshCalls()).toBe(3);
      expect(useAuthStore.getState().status).toBe('authenticated');
    } finally {
      jest.useRealTimers();
    }
  });

  it('refreshes the token when a request comes back 401 and lets it retry', async () => {
    const token = await loginWithFreshToken();
    const nextToken = createJwt(Date.now() + 7_200_000);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: nextToken, refreshToken: ROTATED_REFRESH_TOKEN }),
    );

    await expect(refreshAppAccessToken(token)).resolves.toBe(true);

    expect(calledPaths()).toEqual(['/auth/refresh']);
    await expect(readAppAccessToken()).resolves.toBe(nextToken);
  });

  it('does not refresh again when the 401 came with an already replaced token', async () => {
    await loginWithFreshToken();

    await expect(refreshAppAccessToken('old-token')).resolves.toBe(true);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives up on a 401 when the server rejects the refresh token', async () => {
    const token = await loginWithFreshToken();
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: '만료' }, 401));

    await expect(refreshAppAccessToken(token)).resolves.toBe(false);
  });

  it('throws a session expired error when the server rejects the refresh token', async () => {
    const loggedInAt = Date.now();
    await loginWithFreshToken(loggedInAt + 3_600_000);
    jest.spyOn(Date, 'now').mockReturnValue(loggedInAt + 3_600_000 + 1);
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: '만료' }, 401));

    await expect(readAppAccessToken()).rejects.toMatchObject({ status: 401 });
  });

  it('keeps the session on a network error and fails only that request', async () => {
    const loggedInAt = Date.now();
    const token = await loginWithFreshToken(loggedInAt + 3_600_000);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    // 만료 직전: 기존 토큰으로 보낸다.
    jest.spyOn(Date, 'now').mockReturnValue(loggedInAt + 3_600_000 - 1000);
    await expect(readAppAccessToken()).resolves.toBe(token);

    // 만료 뒤: 로그아웃시키지 않는 에러(401 아님)로 요청만 실패한다.
    jest.spyOn(Date, 'now').mockReturnValue(loggedInAt + 3_600_000 + 1000);
    const error = await readAppAccessToken().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBeUndefined();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('refreshes an expired stored session on startup instead of logging out', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: USER,
        refreshToken: REFRESH_TOKEN,
      }),
    );
    const nextToken = createJwt(Date.now() + 3_600_000);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: nextToken, refreshToken: ROTATED_REFRESH_TOKEN }),
    );

    await initializeAuthSession();

    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: USER });
    await expect(readAppAccessToken()).resolves.toBe(nextToken);
  });

  it('logs out on startup when the stored refresh token is rejected', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: USER,
        refreshToken: REFRESH_TOKEN,
      }),
    );
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 401));

    await initializeAuthSession();

    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
    // 이미 거절된 토큰은 서버에 폐기 요청을 보내지 않는다.
    expect(calledPaths()).toEqual(['/auth/refresh']);
  });

  it('stays signed in on startup when offline, with the stored user', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: USER,
        refreshToken: REFRESH_TOKEN,
      }),
    );
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    await initializeAuthSession();

    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: USER });
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('revokes the refresh token on the server when logging out', async () => {
    await loginWithFreshToken();

    await logout();

    expect(calledPaths()).toContain('/auth/logout');
    expect(bodyOf('/auth/logout')).toEqual({ refreshToken: REFRESH_TOKEN });
  });
});
