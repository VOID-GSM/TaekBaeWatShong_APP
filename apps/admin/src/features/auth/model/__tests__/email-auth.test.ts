import * as SecureStore from 'expo-secure-store';

import {
  initializeAdminAuthSession,
  loginAdminWithEmail,
  logoutAdmin,
  readAdminAccessToken,
  signUpAdminWithEmail,
  STAFF_ONLY_LOGIN_MESSAGE,
} from '../auth';
import { useAdminAuthStore } from '../auth-store';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { scheme: 'taekbaewatshong-admin' } },
}));

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-linking', () => ({ parse: jest.fn() }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));

const API = 'https://api.example.test';
const SESSION_KEY = 'taekbaewatshong.admin.auth.session';
const staff = {
  id: 7,
  email: 'staff@gsm.hs.kr',
  name: '김선생',
  role: 'ADMIN',
  adminType: 'STAFF',
} as const;

function createJwt(exp: number, iat?: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '7', exp, iat })}.signature`;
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

beforeEach(() => {
  jest.resetAllMocks();
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  process.env.EXPO_PUBLIC_API_URL = `${API}/`;
  globalThis.fetch = fetchMock;
  useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
});

afterEach(async () => {
  await logoutAdmin();
  delete process.env.EXPO_PUBLIC_API_URL;
});

describe('loginAdminWithEmail', () => {
  it('logs in through the admin path and stores the refresh token', async () => {
    const token = createJwt(expiresInSeconds(3600));
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token, refreshToken: 'refresh-1' }))
      .mockResolvedValueOnce(jsonResponse(staff));

    await loginAdminWithEmail({ email: ' staff@gsm.hs.kr ', password: 'password1' });

    expect(bodyOf(callsTo('/auth/email/admin/login')[0])).toEqual({
      email: 'staff@gsm.hs.kr',
      password: 'password1',
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_KEY,
      expect.stringContaining('"refreshToken":"refresh-1"'),
    );
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'authenticated', user: staff });
    await expect(readAdminAccessToken()).resolves.toBe(token);
  });

  it('explains a 403 (not an admin) and leaves store.error alone', async () => {
    useAdminAuthStore.setState({ error: '소셜 로그인 문구' });
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 403));

    await expect(
      loginAdminWithEmail({ email: 'student@gsm.hs.kr', password: 'password1' }),
    ).rejects.toThrow('관리자 계정이 아니에요. 초대 코드로 먼저 가입해 주세요.');

    expect(useAdminAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      error: '소셜 로그인 문구',
    });
  });

  it('rejects an admin who is not 학생생활안전부', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(jsonResponse({ ...staff, adminType: 'DRIVER' }));

    await expect(
      loginAdminWithEmail({ email: 'driver@gsm.hs.kr', password: 'password1' }),
    ).rejects.toThrow(STAFF_ONLY_LOGIN_MESSAGE);
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });
});

describe('signUpAdminWithEmail', () => {
  it('normalizes the invite code and logs in', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(jsonResponse(staff));

    await signUpAdminWithEmail({
      email: 'staff@gsm.hs.kr',
      password: 'password1',
      name: ' 김선생 ',
      inviteCode: 'k7q2-m9xa',
    });

    expect(bodyOf(callsTo('/auth/email/admin/signup')[0])).toEqual({
      email: 'staff@gsm.hs.kr',
      password: 'password1',
      name: '김선생',
      inviteCode: 'K7Q2M9XA',
    });
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
  });

  it('omits an empty invite code', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(expiresInSeconds(3600)) }))
      .mockResolvedValueOnce(jsonResponse(staff));

    await signUpAdminWithEmail({
      email: 'staff@gsm.hs.kr',
      password: 'password1',
      name: '김선생',
      inviteCode: ' - ',
    });

    expect(bodyOf(callsTo('/auth/email/admin/signup')[0])).not.toHaveProperty('inviteCode');
  });

  it('shows the invite code reason of a 400', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: '유효하지 않은 초대 코드입니다.' }, 400),
    );

    await expect(
      signUpAdminWithEmail({
        email: 'staff@gsm.hs.kr',
        password: 'password1',
        name: '김선생',
        inviteCode: 'K7Q2M9XA',
      }),
    ).rejects.toThrow('유효하지 않은 초대 코드입니다.');
  });
});

describe('refresh token', () => {
  async function login(refreshToken = 'refresh-1') {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ token: createJwt(expiresInSeconds(3600)), refreshToken }),
      )
      .mockResolvedValueOnce(jsonResponse(staff));
    await loginAdminWithEmail({ email: 'staff@gsm.hs.kr', password: 'password1' });
  }

  it('refreshes once for concurrent requests and stores the rotated token', async () => {
    await login();
    const newToken = createJwt(expiresInSeconds(7200));
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: newToken, refreshToken: 'refresh-2' }));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await expect(Promise.all([readAdminAccessToken(), readAdminAccessToken()])).resolves.toEqual([
        newToken,
        newToken,
      ]);
      expect(callsTo('/auth/refresh')).toHaveLength(1);
      expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
        SESSION_KEY,
        expect.stringContaining('"refreshToken":"refresh-2"'),
      );
    } finally {
      now.mockRestore();
    }
  });

  it('signs out when the refresh token is rejected', async () => {
    await login();
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: '다시 로그인해주세요.' }, 401));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await expect(readAdminAccessToken()).rejects.toMatchObject({ status: 401 });
      expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
    } finally {
      now.mockRestore();
    }
  });

  it('keeps the session when refreshing fails offline', async () => {
    await login();
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601 * 1000);

    try {
      await expect(readAdminAccessToken()).rejects.toThrow('네트워크 오류가 발생했습니다.');
      expect(useAdminAuthStore.getState().status).toBe('authenticated');
    } finally {
      now.mockRestore();
    }
  });

  it('keeps a restored expired session that has a refresh token', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(
      JSON.stringify({
        accessToken: 'expired',
        expiresAt: Date.now() - 1000,
        user: staff,
        refreshToken: 'refresh-1',
      }),
    );

    await initializeAdminAuthSession();

    expect(useAdminAuthStore.getState().status).toBe('authenticated');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('still drops a restored expired session without a refresh token', async () => {
    jest
      .mocked(SecureStore.getItemAsync)
      .mockResolvedValue(
        JSON.stringify({ accessToken: 'expired', expiresAt: Date.now() - 1000, user: staff }),
      );

    await initializeAdminAuthSession();

    expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
  });

  it('revokes the refresh token on logout', async () => {
    await login('refresh-1');

    await logoutAdmin();

    expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-1' });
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
      .mockResolvedValueOnce(jsonResponse(staff));
    await loginAdminWithEmail({ email: 'staff@gsm.hs.kr', password: 'password1' });

    await jest.advanceTimersByTimeAsync(10 * 60_000);

    expect(callsTo('/auth/refresh')).toHaveLength(0);
    await expect(readAdminAccessToken()).resolves.toBe(token);
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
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
      .mockResolvedValueOnce(jsonResponse(staff));
    await loginAdminWithEmail({ email: 'staff@gsm.hs.kr', password: 'password1' });

    // 유효 기간(10초)이 미리 재발급하는 시간(1분)보다 짧아 바로 한 번 재발급한다.
    await jest.advanceTimersByTimeAsync(0);
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(29_000);
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(1_000);
    expect(callsTo('/auth/refresh')).toHaveLength(2);
  });
});
