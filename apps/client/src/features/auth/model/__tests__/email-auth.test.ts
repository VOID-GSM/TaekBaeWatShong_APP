import { waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import {
  initializeAuthSession,
  loginWithEmail,
  logout,
  readAppAccessToken,
  setLogoutCleanup,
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

const API = 'https://api.example.test';
const SESSION_KEY = 'taekbaewatshong.auth.session';
const student = { id: 1, email: 's25048@gsm.hs.kr', name: '홍길동', role: 'STUDENT' } as const;

function createJwt(exp: number, iat?: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '1', exp, iat })}.signature`;
}

function expiresInSeconds(seconds: number): number {
  return Math.floor(Date.now() / 1000) + seconds;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response(null, { status: 204 })),
);

function callsTo(path: string) {
  return fetchMock.mock.calls.filter(([url]) => url === `${API}${path}`);
}

function bodyOf(call: [RequestInfo | URL, RequestInit?] | undefined): unknown {
  return JSON.parse(String(call?.[1]?.body));
}

async function loginWithRefreshToken(refreshToken = 'refresh-1') {
  const token = createJwt(expiresInSeconds(3600));
  fetchMock
    .mockResolvedValueOnce(jsonResponse({ token, refreshToken }))
    .mockResolvedValueOnce(jsonResponse(student));
  await loginWithEmail({ email: 's25048@gsm.hs.kr', password: 'password1' });
  return token;
}

beforeEach(() => {
  jest.resetAllMocks();
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  process.env.EXPO_PUBLIC_API_URL = `${API}/`;
  globalThis.fetch = fetchMock;
  useAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
});

afterEach(async () => {
  jest.useRealTimers();
  await logout();
  delete process.env.EXPO_PUBLIC_API_URL;
});

describe('loginWithEmail', () => {
  it('logs in and stores the session with the refresh token', async () => {
    const token = await loginWithRefreshToken();

    expect(callsTo('/auth/email/login')).toHaveLength(1);
    expect(bodyOf(callsTo('/auth/email/login')[0])).toEqual({
      email: 's25048@gsm.hs.kr',
      password: 'password1',
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_KEY,
      expect.stringContaining('"refreshToken":"refresh-1"'),
    );
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: student });
    await expect(readAppAccessToken()).resolves.toBe(token);
  });

  it('trims the email before sending', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(jsonResponse(student));

    await loginWithEmail({ email: '  s25048@gsm.hs.kr ', password: 'password1' });

    expect(bodyOf(callsTo('/auth/email/login')[0])).toMatchObject({ email: 's25048@gsm.hs.kr' });
  });

  it('throws an app message on 401 and leaves store.error alone', async () => {
    useAuthStore.setState({ error: 'DataGSM 문구' });
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 401));

    await expect(
      loginWithEmail({ email: 's25048@gsm.hs.kr', password: 'wrong-password' }),
    ).rejects.toThrow('이메일 또는 비밀번호가 맞지 않아요');

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      error: 'DataGSM 문구',
    });
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('rejects an ADMIN account', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(
        jsonResponse({ id: 9, email: 'staff@gsm.hs.kr', name: '관리자', role: 'ADMIN' }),
      );

    await expect(
      loginWithEmail({ email: 'staff@gsm.hs.kr', password: 'password1' }),
    ).rejects.toThrow('학생·선생님 계정으로만 로그인할 수 있습니다.');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});

describe('signUpWithEmail', () => {
  it('sends the student number only for a student', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(jsonResponse({ ...student, role: 'TEACHER' }));

    await signUpWithEmail({
      email: ' t@gsm.hs.kr ',
      password: 'password1',
      name: ' 선생님 ',
      role: 'TEACHER',
      studentNumber: '2104',
    });

    expect(bodyOf(callsTo('/auth/email/signup')[0])).toEqual({
      email: 't@gsm.hs.kr',
      password: 'password1',
      name: '선생님',
      role: 'TEACHER',
    });
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('shows the server reason of a 400 (not verified)', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: '이메일 인증을 먼저 완료해 주세요.' }, 400),
    );

    await expect(
      signUpWithEmail({
        email: 's@gsm.hs.kr',
        password: 'password1',
        name: '학생',
        role: 'STUDENT',
        studentNumber: '2104',
      }),
    ).rejects.toThrow('이메일 인증을 먼저 완료해 주세요.');
    expect(useAuthStore.getState().error).toBeNull();
  });
});

describe('refresh token', () => {
  it('refreshes an expired access token once for concurrent requests and stores the rotated token', async () => {
    await loginWithRefreshToken('refresh-1');
    const newToken = createJwt(expiresInSeconds(7200));
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: newToken, refreshToken: 'refresh-2' }));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      const tokens = await Promise.all([readAppAccessToken(), readAppAccessToken()]);

      expect(tokens).toEqual([newToken, newToken]);
      expect(callsTo('/auth/refresh')).toHaveLength(1);
      expect(bodyOf(callsTo('/auth/refresh')[0])).toEqual({ refreshToken: 'refresh-1' });
      expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
        SESSION_KEY,
        expect.stringContaining('"refreshToken":"refresh-2"'),
      );
    } finally {
      now.mockRestore();
    }
  });

  it('signs out when the server rejects the refresh token (401)', async () => {
    await loginWithRefreshToken();
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: '다시 로그인해주세요.' }, 401));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await expect(readAppAccessToken()).rejects.toMatchObject({ status: 401 });
      // 거절된 refresh token 으로 다시 재발급·폐기하지 않는다.
      expect(callsTo('/auth/refresh')).toHaveLength(1);
      expect(callsTo('/auth/logout')).toHaveLength(0);
      expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
      await expect(readAppAccessToken()).resolves.toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it('keeps the session when refreshing fails offline', async () => {
    await loginWithRefreshToken();
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await expect(readAppAccessToken()).rejects.toThrow('네트워크 오류가 발생했습니다.');
      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });

  it('keeps a restored session whose access token expired while it has a refresh token', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: student,
        refreshToken: 'refresh-1',
      }),
    );
    const newToken = createJwt(expiresInSeconds(3600));
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: newToken, refreshToken: 'refresh-2' }));

    await initializeAuthSession();

    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    await expect(readAppAccessToken()).resolves.toBe(newToken);
  });

  it('refreshes ahead of expiry from the timer', async () => {
    jest.useFakeTimers();
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'token',
        expiresAt: Date.now() + 120_000,
        user: student,
        refreshToken: 'refresh-1',
      }),
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ token: createJwt(expiresInSeconds(3600)), refreshToken: 'refresh-2' }),
    );
    await initializeAuthSession();

    await jest.advanceTimersByTimeAsync(59_000);
    expect(callsTo('/auth/refresh')).toHaveLength(0);

    await jest.advanceTimersByTimeAsync(1_000);
    expect(callsTo('/auth/refresh')).toHaveLength(1);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('revokes the refresh token on logout without waiting', async () => {
    await loginWithRefreshToken('refresh-1');
    fetchMock.mockImplementationOnce(() => new Promise<Response>(() => {}));

    await logout();

    expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-1' });
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});

describe('device clock', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses the token lifetime when the device clock runs ahead of the server', async () => {
    jest.useFakeTimers();
    // 기기 시계가 서버보다 2시간 빠르다 — exp 를 그대로 비교하면 받자마자 만료로 보인다.
    const serverNow = Math.floor(Date.now() / 1000) - 2 * 3600;
    const token = createJwt(serverNow + 3600, serverNow);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token, refreshToken: 'refresh-1' }))
      .mockResolvedValueOnce(jsonResponse(student));
    await loginWithEmail({ email: 's25048@gsm.hs.kr', password: 'password1' });

    await jest.advanceTimersByTimeAsync(10 * 60_000);

    expect(callsTo('/auth/refresh')).toHaveLength(0);
    await expect(readAppAccessToken()).resolves.toBe(token);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('waits at least 30 seconds between refreshes even for a very short-lived token', async () => {
    jest.useFakeTimers();
    let issued = 0;
    fetchMock.mockImplementation(async (url) => {
      if (url === `${API}/auth/refresh`) {
        issued += 1;
        const now = Math.floor(Date.now() / 1000);
        return jsonResponse({
          token: createJwt(now + 10, now),
          refreshToken: `refresh-${issued + 1}`,
        });
      }
      return new Response(null, { status: 204 });
    });
    const now = Math.floor(Date.now() / 1000);
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ token: createJwt(now + 10, now), refreshToken: 'refresh-1' }),
      )
      .mockResolvedValueOnce(jsonResponse(student));
    await loginWithEmail({ email: 's25048@gsm.hs.kr', password: 'password1' });

    // 유효 기간(10초)이 미리 재발급하는 시간(1분)보다 짧아 바로 한 번 재발급한다.
    await jest.advanceTimersByTimeAsync(0);
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(29_000);
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(1_000);
    expect(callsTo('/auth/refresh')).toHaveLength(2);
  });
});

describe('logout with an expired access token', () => {
  afterEach(() => {
    setLogoutCleanup(null);
  });

  it('refreshes first, cleans up with the new access token, then revokes the new refresh token', async () => {
    const cleanup = jest.fn(async (_accessToken: string) => {});
    setLogoutCleanup(cleanup);
    await loginWithRefreshToken('refresh-1');
    const newToken = createJwt(expiresInSeconds(7200));
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: newToken, refreshToken: 'refresh-2' }));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await logout();
      // 화면 전환은 재발급을 기다리지 않는다.
      expect(useAuthStore.getState().status).toBe('unauthenticated');

      await waitFor(() => expect(cleanup).toHaveBeenCalledWith(newToken));
      expect(bodyOf(callsTo('/auth/refresh')[0])).toEqual({ refreshToken: 'refresh-1' });
      await waitFor(() =>
        expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-2' }),
      );
    } finally {
      now.mockRestore();
    }
  });

  it('still cleans up with the old token when refreshing fails', async () => {
    const cleanup = jest.fn(async (_accessToken: string) => {});
    setLogoutCleanup(cleanup);
    const oldToken = await loginWithRefreshToken('refresh-1');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await logout();

      await waitFor(() => expect(cleanup).toHaveBeenCalledWith(oldToken));
      await waitFor(() =>
        expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-1' }),
      );
    } finally {
      now.mockRestore();
    }
  });

  it('does not refresh when the access token is still valid', async () => {
    const cleanup = jest.fn(async (_accessToken: string) => {});
    setLogoutCleanup(cleanup);
    const token = await loginWithRefreshToken('refresh-1');

    await logout();

    expect(cleanup).toHaveBeenCalledWith(token);
    expect(callsTo('/auth/refresh')).toHaveLength(0);
    expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-1' });
  });
});
