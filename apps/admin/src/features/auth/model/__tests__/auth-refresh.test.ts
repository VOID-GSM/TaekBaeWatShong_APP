import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import {
  initializeAdminAuthSession,
  loginAdmin,
  logoutAdmin,
  readAdminAccessToken,
  refreshAdminAccessToken,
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

jest.mock('expo-linking', () => ({
  parse: jest.fn(),
}));

jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
}));

const SESSION_KEY = 'taekbaewatshong.admin.auth.session';
const HOUR_MS = 60 * 60 * 1000;
const staff = {
  id: 7,
  email: 'staff@example.test',
  name: '김선생',
  role: 'ADMIN',
  adminType: 'STAFF',
};

/** 서버 시계로 `issuedAtMs` 에 발급한 1시간짜리 토큰 */
function createJwt(issuedAtMs: number, label = 'a'): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const iat = Math.floor(issuedAtMs / 1000);
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '7', iat, exp: iat + 3600 })}.${label}`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response()),
);

function callsTo(path: string) {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith(path));
}

function bodyOf(call: [RequestInfo | URL, RequestInit?] | undefined): unknown {
  return JSON.parse(String(call?.[1]?.body));
}

async function login(token: string, refreshToken: string | null = 'refresh-1') {
  jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
    type: 'success',
    url: 'taekbaewatshong-admin://oauth2/redirect?code=one-time-code',
  });
  fetchMock
    .mockResolvedValueOnce(jsonResponse({ token, refreshToken: refreshToken ?? undefined }))
    .mockResolvedValueOnce(jsonResponse(staff));
  await loginAdmin('datagsm');
}

function storedSession(overrides: object) {
  return JSON.stringify({ accessToken: 'old-token', user: staff, ...overrides });
}

describe('관리자 refresh token 재발급', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(Linking.parse).mockImplementation((url) => ({
      scheme: null,
      hostname: null,
      path: null,
      queryParams: Object.fromEntries(new URL(url).searchParams),
    }));
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test';
    globalThis.fetch = fetchMock;
    useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  afterEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    await logoutAdmin().catch(() => {});
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it('로그인하면 refresh token 과 이 기기 시계 기준 만료 시각을 저장한다', async () => {
    // 서버 시계가 기기보다 2시간 빠르다 — exp 를 그대로 쓰면 토큰이 이미 만료된 것처럼 보인다.
    const now = Date.now();
    const token = createJwt(now + 2 * HOUR_MS);

    await login(token);

    const saved = JSON.parse(String(jest.mocked(SecureStore.setItemAsync).mock.calls[0]?.[1]));
    expect(saved).toMatchObject({ accessToken: token, refreshToken: 'refresh-1', user: staff });
    expect(saved.expiresAt).toBeGreaterThanOrEqual(now + HOUR_MS - 1000);
    expect(saved.expiresAt).toBeLessThanOrEqual(Date.now() + HOUR_MS);
    await expect(readAdminAccessToken()).resolves.toBe(token);
    expect(callsTo('/auth/refresh')).toHaveLength(0);
  });

  it('만료가 가까우면 동시에 온 요청들도 재발급을 한 번만 보내고 새 refresh token 으로 바꿔 저장한다', async () => {
    const token = createJwt(Date.now());
    await login(token);
    const fresh = createJwt(Date.now(), 'fresh');
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: fresh, refreshToken: 'refresh-2' }));
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + HOUR_MS - 30_000);

    const tokens = await Promise.all([readAdminAccessToken(), readAdminAccessToken()]);

    expect(tokens).toEqual([fresh, fresh]);
    expect(callsTo('/auth/refresh')).toHaveLength(1);
    expect(bodyOf(callsTo('/auth/refresh')[0])).toEqual({ refreshToken: 'refresh-1' });
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      SESSION_KEY,
      expect.stringContaining('"refreshToken":"refresh-2"'),
    );
  });

  it('서버가 refresh token 을 거절하면 세션 만료 에러를 던진다', async () => {
    await login(createJwt(Date.now()));
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: '만료된 토큰' }, 401));
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + HOUR_MS + 1000);

    await expect(readAdminAccessToken()).rejects.toMatchObject({ status: 401 });
  });

  it('재발급이 네트워크 오류로 실패해도 아직 만료 전이면 기존 토큰으로 보낸다', async () => {
    const token = createJwt(Date.now());
    await login(token);
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + HOUR_MS - 30_000);

    await expect(readAdminAccessToken()).resolves.toBe(token);
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
  });

  it('만료 직전에 타이머로 미리 재발급한다', async () => {
    jest.useFakeTimers({ now: Date.now() });
    await login(createJwt(Date.now()));
    const fresh = createJwt(Date.now() + HOUR_MS, 'fresh');
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: fresh, refreshToken: 'refresh-2' }));

    await jest.advanceTimersByTimeAsync(HOUR_MS - 60_000);

    expect(callsTo('/auth/refresh')).toHaveLength(1);
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
    await expect(readAdminAccessToken()).resolves.toBe(fresh);
  });

  it('타이머 재발급이 네트워크 오류로 실패하면 5초 뒤 다시 시도하고 간격을 늘린다', async () => {
    jest.useFakeTimers({ now: Date.now() });
    await login(createJwt(Date.now()));
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await jest.advanceTimersByTimeAsync(HOUR_MS - 60_000);
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(4_999);
    expect(callsTo('/auth/refresh')).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(callsTo('/auth/refresh')).toHaveLength(2);

    // 두 번째 실패 뒤에는 15초를 기다린다.
    await jest.advanceTimersByTimeAsync(14_999);
    expect(callsTo('/auth/refresh')).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(1);
    expect(callsTo('/auth/refresh')).toHaveLength(3);
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
  });

  it('refresh token 이 없는 예전 세션은 만료되면 그대로 로그아웃한다', async () => {
    jest.useFakeTimers({ now: Date.now() });
    await login(createJwt(Date.now()), null);

    await jest.advanceTimersByTimeAsync(HOUR_MS);

    expect(callsTo('/auth/refresh')).toHaveLength(0);
    expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
  });

  describe('앱을 켤 때 만료된 세션', () => {
    it('refresh token 으로 재발급해 로그인을 이어 간다', async () => {
      jest
        .mocked(SecureStore.getItemAsync)
        .mockResolvedValue(storedSession({ expiresAt: Date.now() - 1000, refreshToken: 'r-1' }));
      const fresh = createJwt(Date.now(), 'fresh');
      fetchMock.mockResolvedValueOnce(jsonResponse({ token: fresh, refreshToken: 'r-2' }));

      await initializeAdminAuthSession();

      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'authenticated', user: staff });
      await expect(readAdminAccessToken()).resolves.toBe(fresh);
    });

    it('서버가 거절하면 저장된 세션을 지우고 로그아웃 상태로 둔다', async () => {
      jest
        .mocked(SecureStore.getItemAsync)
        .mockResolvedValue(storedSession({ expiresAt: Date.now() - 1000, refreshToken: 'r-1' }));
      fetchMock.mockResolvedValueOnce(jsonResponse({}, 401));

      await initializeAdminAuthSession();

      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', user: null });
    });

    it('오프라인이면 저장된 사용자로 들어가고 세션을 지우지 않는다', async () => {
      jest
        .mocked(SecureStore.getItemAsync)
        .mockResolvedValue(storedSession({ expiresAt: Date.now() - 1000, refreshToken: 'r-1' }));
      fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

      await initializeAdminAuthSession();

      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
      expect(useAdminAuthStore.getState()).toMatchObject({ status: 'authenticated', user: staff });
    });

    it('refresh token 이 없으면 예전처럼 지운다', async () => {
      jest
        .mocked(SecureStore.getItemAsync)
        .mockResolvedValue(storedSession({ expiresAt: Date.now() - 1000 }));

      await initializeAdminAuthSession();

      expect(fetchMock).not.toHaveBeenCalled();
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_KEY);
      expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
    });
  });

  describe('refreshAdminAccessToken (401 응답)', () => {
    it('401 을 받은 토큰으로 재발급하고 true 를 돌려준다', async () => {
      const token = createJwt(Date.now());
      await login(token);
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ token: createJwt(Date.now(), 'fresh'), refreshToken: 'refresh-2' }),
      );

      await expect(refreshAdminAccessToken(token)).resolves.toBe(true);
      expect(callsTo('/auth/refresh')).toHaveLength(1);
    });

    it('그사이 다른 요청이 이미 재발급했으면 다시 재발급하지 않는다', async () => {
      await login(createJwt(Date.now()));

      await expect(refreshAdminAccessToken('earlier-token')).resolves.toBe(true);
      expect(callsTo('/auth/refresh')).toHaveLength(0);
    });

    it('재발급이 거절되면 false 를 돌려준다', async () => {
      const token = createJwt(Date.now());
      await login(token);
      fetchMock.mockResolvedValueOnce(jsonResponse({}, 401));

      await expect(refreshAdminAccessToken(token)).resolves.toBe(false);
    });

    it('refresh token 이 없는 세션이면 false 를 돌려준다', async () => {
      const token = createJwt(Date.now());
      await login(token, null);

      await expect(refreshAdminAccessToken(token)).resolves.toBe(false);
    });
  });

  it('로그아웃하면 서버의 refresh token 을 폐기한다', async () => {
    await login(createJwt(Date.now()));

    await logoutAdmin();

    expect(callsTo('/auth/logout')).toHaveLength(1);
    expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'refresh-1' });
    expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
  });

  it('학생생활안전부가 아니라 로그인을 막으면 받은 refresh token 을 폐기한다', async () => {
    jest.mocked(WebBrowser.openAuthSessionAsync).mockResolvedValue({
      type: 'success',
      url: 'taekbaewatshong-admin://oauth2/redirect?code=one-time-code',
    });
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(Date.now()), refreshToken: 'r-x' }))
      .mockResolvedValueOnce(jsonResponse({ ...staff, adminType: 'DRIVER' }));

    await expect(loginAdmin('datagsm')).rejects.toThrow();

    expect(bodyOf(callsTo('/auth/logout')[0])).toEqual({ refreshToken: 'r-x' });
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });
});
