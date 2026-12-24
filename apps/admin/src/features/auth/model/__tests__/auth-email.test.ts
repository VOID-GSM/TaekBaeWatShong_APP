import { AuthError } from '@taekbae/api';
import * as SecureStore from 'expo-secure-store';

import { requestOAuthCode } from '../../api/oauth-login';
import {
  loginAdmin,
  loginAdminWithEmail,
  logoutAdmin,
  readAdminAccessToken,
  registerAdminWithEmail,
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
jest.mock('../../api/oauth-login', () => ({ requestOAuthCode: jest.fn() }));

const API = 'https://api.example.test';
const staff = {
  id: 7,
  email: 'staff@gsm.hs.kr',
  name: '김선생',
  role: 'ADMIN',
  adminType: 'STAFF',
};

function createJwt(issuedAtMs = Date.now()): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const iat = Math.floor(issuedAtMs / 1000);
  return `${encode({ alg: 'HS256' })}.${encode({ sub: '7', iat, exp: iat + 3600 })}.sig`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response(null, { status: 204 })),
);

function paths(): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url).replace(API, ''));
}

function bodyOf(path: string): unknown {
  const call = fetchMock.mock.calls.find(([url]) => String(url) === `${API}${path}`);
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined;
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

describe('관리자 이메일 로그인·등록', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    fetchMock.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
    process.env.EXPO_PUBLIC_API_URL = API;
    globalThis.fetch = fetchMock;
    useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  afterEach(async () => {
    await logoutAdmin().catch(() => {});
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it('이메일로 로그인하면 세션을 저장하고 로그인 상태가 된다', async () => {
    const token = createJwt();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token, refreshToken: 'refresh-1' }))
      .mockResolvedValueOnce(jsonResponse(staff));

    await loginAdminWithEmail(staff.email, 'password1234');

    expect(bodyOf('/auth/email/admin/login')).toEqual({
      email: staff.email,
      password: 'password1234',
    });
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'authenticated', user: staff });
    expect(SecureStore.setItemAsync).toHaveBeenCalled();
    await expect(readAdminAccessToken()).resolves.toBe(token);
  });

  it('관리자가 아니면(403) 로그인 상태를 바꾸지 않고 AuthError 를 던진다', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 403));

    const error = await loginAdminWithEmail(staff.email, 'password1234').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AuthError);
    expect((error as AuthError).message).toBe('관리자 계정이 아닙니다.');
    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'unauthenticated', error: null });
  });

  it('로그인하는 동안 스토어를 loading 으로 두고 남아 있던 오류를 지운다', async () => {
    useAdminAuthStore.setState({ error: '이전 소셜 로그인 오류' });
    let respond: (response: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        respond = resolve;
      }),
    );

    const pending = loginAdminWithEmail(staff.email, 'password1234').catch((e: unknown) => e);

    expect(useAdminAuthStore.getState()).toMatchObject({ status: 'loading', error: null });
    respond(jsonResponse({}, 401));
    await expect(pending).resolves.toBeInstanceOf(AuthError);
    expect(useAdminAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      error: null,
    });
  });

  it('이메일 로그인 중에는 소셜 로그인을 시작하지 않는다', async () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    void loginAdminWithEmail(staff.email, 'password1234');

    await expect(loginAdmin('google')).resolves.toBe(false);

    expect(requestOAuthCode).not.toHaveBeenCalled();
    expect(useAdminAuthStore.getState().status).toBe('loading');
  });

  it('다른 로그인이 진행 중이면 이메일 로그인·등록을 요청하지 않는다', async () => {
    useAdminAuthStore.setState({ status: 'loading' });

    await expect(loginAdminWithEmail(staff.email, 'password1234')).rejects.toThrow(
      '다른 로그인이 진행 중이에요. 잠시 후 다시 시도해 주세요.',
    );
    await expect(
      registerAdminWithEmail({
        inviteCode: 'K7Q2M9XA',
        name: '김선생',
        email: staff.email,
        password: 'password1234',
      }),
    ).rejects.toBeInstanceOf(AuthError);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useAdminAuthStore.getState().status).toBe('loading');
  });

  it('학생생활안전부가 아닌 관리자는 막고 받은 refresh token 을 폐기한다', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(), refreshToken: 'refresh-x' }))
      .mockResolvedValueOnce(jsonResponse({ ...staff, adminType: 'KIOSK' }));

    await expect(loginAdminWithEmail(staff.email, 'password1234')).rejects.toThrow(
      STAFF_ONLY_LOGIN_MESSAGE,
    );
    await flush();

    expect(useAdminAuthStore.getState().status).toBe('unauthenticated');
    expect(bodyOf('/auth/logout')).toEqual({ refreshToken: 'refresh-x' });
  });

  it('초대 코드로 등록할 때 코드를 정규화해 보내고 바로 로그인한다', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: createJwt(), refreshToken: 'refresh-1' }))
      .mockResolvedValueOnce(jsonResponse(staff));

    await registerAdminWithEmail({
      inviteCode: 'k7q2-m9xa',
      name: '김선생',
      email: staff.email,
      password: 'password1234',
    });

    expect(paths()[0]).toBe('/auth/email/admin/signup');
    expect(bodyOf('/auth/email/admin/signup')).toEqual({
      email: staff.email,
      password: 'password1234',
      name: '김선생',
      inviteCode: 'K7Q2M9XA',
    });
    expect(useAdminAuthStore.getState().status).toBe('authenticated');
  });

  it.each([
    [401, '이미 이메일로 가입한 계정입니다. 그 계정의 비밀번호를 입력해 주세요.'],
    [
      409,
      '소셜 계정으로 가입한 이메일입니다. 초대 코드 화면에서 그 소셜 로그인으로 등록해 주세요.',
    ],
  ])('등록이 %d 으로 실패하면 사유 문구를 담아 던진다', async (status, message) => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, status));

    await expect(
      registerAdminWithEmail({
        inviteCode: 'K7Q2M9XA',
        name: '김선생',
        email: staff.email,
        password: 'password1234',
      }),
    ).rejects.toMatchObject({ status, message });
  });

  it('초대 코드 오류는 서버가 보낸 문구를 쓴다', async () => {
    const message =
      '유효하지 않은 초대 코드입니다. 만료되었거나 사용 인원이 다 찬 코드일 수 있습니다.';
    fetchMock.mockResolvedValueOnce(jsonResponse({ message }, 400));

    await expect(
      registerAdminWithEmail({
        inviteCode: 'K7Q2M9XA',
        name: '김선생',
        email: staff.email,
        password: 'password1234',
      }),
    ).rejects.toMatchObject({ status: 400, message });
  });
});
