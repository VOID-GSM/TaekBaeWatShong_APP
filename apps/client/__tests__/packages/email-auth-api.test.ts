import {
  AuthError,
  confirmEmailVerification,
  exchangeAuthCode,
  loginWithEmail,
  refreshAuthTokens,
  revokeRefreshToken,
  sendEmailVerification,
  signUpAdminWithEmail,
  signUpWithEmail,
} from '@taekbae/api';
import { tokenResponseSchema } from '@taekbae/types';

// 로그인 전 요청은 axios 가 아닌 fetch 로 보낸다. 네트워크 대신 fetch 를 바꿔 끼운다.
const BASE_URL = 'https://api.example.test';
const TOKENS = { accessToken: 'access', refreshToken: 'refresh' };

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response()),
);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function expectPost(path: string, body: unknown): void {
  expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function catchAuthError(promise: Promise<unknown>): Promise<AuthError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AuthError);
    return error as AuthError;
  }
  throw new Error('expected an AuthError');
}

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

describe('tokenResponseSchema', () => {
  it('accepts a token response with or without a refresh token', () => {
    expect(tokenResponseSchema.parse({ token: 'a', refreshToken: 'r' })).toEqual({
      token: 'a',
      refreshToken: 'r',
    });
    expect(tokenResponseSchema.parse({ token: 'a' })).toEqual({ token: 'a' });
  });
});

describe('sendEmailVerification', () => {
  it('posts the email and parses the timers', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ expiresInSeconds: 300, resendAvailableInSeconds: 60 }),
    );

    await expect(sendEmailVerification(BASE_URL, 'a@gsm.hs.kr')).resolves.toEqual({
      expiresInSeconds: 300,
      resendAvailableInSeconds: 60,
    });
    expectPost('/auth/email/verification', { email: 'a@gsm.hs.kr' });
  });

  it('keeps the status and the server message of a failure', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: '인증번호는 1분에 한 번만 요청할 수 있습니다.' }, 429),
    );

    const error = await catchAuthError(sendEmailVerification(BASE_URL, 'a@gsm.hs.kr'));

    expect(error).toMatchObject({
      status: 429,
      serverMessage: '인증번호는 1분에 한 번만 요청할 수 있습니다.',
      message: '인증번호는 1분에 한 번만 요청할 수 있습니다.',
    });
  });

  it('rejects a malformed success response', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ expiresInSeconds: '300' }));

    await expect(sendEmailVerification(BASE_URL, 'a@gsm.hs.kr')).rejects.toThrow(
      '응답 형식이 올바르지 않습니다',
    );
  });
});

describe('confirmEmailVerification', () => {
  it('posts the email and code and accepts 204', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(
      confirmEmailVerification(BASE_URL, { email: 'a@gsm.hs.kr', code: '123456' }),
    ).resolves.toBeUndefined();
    expectPost('/auth/email/verification/confirm', { email: 'a@gsm.hs.kr', code: '123456' });
  });
});

describe('signUpWithEmail', () => {
  it('posts the sign-up body and returns the access token', async () => {
    const request = {
      email: 'a@gsm.hs.kr',
      password: 'password1',
      name: '홍길동',
      role: 'STUDENT' as const,
      studentNumber: '2104',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access', refreshToken: 'refresh' }));

    await expect(signUpWithEmail(BASE_URL, request)).resolves.toEqual(TOKENS);
    expectPost('/auth/email/signup', request);
  });

  it('has no server message for a validation error without a reason', async () => {
    // Spring 기본 오류 본문 — message 가 비어 있다.
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { status: 400, error: 'Bad Request', message: '', path: '/auth/email/signup' },
        400,
      ),
    );

    const error = await catchAuthError(
      signUpWithEmail(BASE_URL, {
        email: 'a@gsm.hs.kr',
        password: 'password1',
        name: '홍길동',
        role: 'TEACHER',
      }),
    );

    expect(error.status).toBe(400);
    expect(error.serverMessage).toBeUndefined();
    expect(error.message).toBe('요청을 처리하지 못했습니다. (HTTP 400)');
  });

  it('has no server message when the failure body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('oops', { status: 409 }));

    const error = await catchAuthError(
      signUpWithEmail(BASE_URL, {
        email: 'a@gsm.hs.kr',
        password: 'password1',
        name: '홍길동',
        role: 'TEACHER',
      }),
    );

    expect(error).toMatchObject({ status: 409, serverMessage: undefined });
  });
});

describe('loginWithEmail', () => {
  it.each([
    ['client', '/auth/email/login'],
    ['admin', '/auth/email/admin/login'],
  ] as const)('logs in through the %s path', async (audience, path) => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access', refreshToken: 'refresh' }));

    await expect(
      loginWithEmail(BASE_URL, { email: 'a@gsm.hs.kr', password: 'password1' }, audience),
    ).resolves.toEqual(TOKENS);
    expectPost(path, { email: 'a@gsm.hs.kr', password: 'password1' });
  });

  it('maps a network failure to an AuthError without a status', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    const error = await catchAuthError(
      loginWithEmail(BASE_URL, { email: 'a@gsm.hs.kr', password: 'x' }, 'client'),
    );

    expect(error).toMatchObject({ message: '네트워크 오류가 발생했습니다.', status: undefined });
  });

  it('rejects a token response without a token', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ refreshToken: 'refresh' }));

    await expect(
      loginWithEmail(BASE_URL, { email: 'a@gsm.hs.kr', password: 'x' }, 'client'),
    ).rejects.toThrow('응답 형식이 올바르지 않습니다');
  });
});

describe('signUpAdminWithEmail', () => {
  it('posts the admin sign-up body and returns the access token', async () => {
    const request = {
      email: 'staff@gsm.hs.kr',
      password: 'password1',
      name: '관리자',
      inviteCode: 'K7Q2M9XA',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access', refreshToken: 'refresh' }));

    await expect(signUpAdminWithEmail(BASE_URL, request)).resolves.toEqual(TOKENS);
    expectPost('/auth/email/admin/signup', request);
  });

  it('keeps the invite code message of a 400', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: '초대 코드 형식이 올바르지 않습니다.' }, 400),
    );

    const error = await catchAuthError(
      signUpAdminWithEmail(BASE_URL, {
        email: 'staff@gsm.hs.kr',
        password: 'password1',
        name: '관리자',
        inviteCode: 'BAD',
      }),
    );

    expect(error).toMatchObject({
      status: 400,
      serverMessage: '초대 코드 형식이 올바르지 않습니다.',
    });
  });
});

describe('exchangeAuthCode', () => {
  it('returns both tokens', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access', refreshToken: 'refresh' }));

    await expect(exchangeAuthCode(BASE_URL, 'code')).resolves.toEqual(TOKENS);
  });

  it('returns a null refresh token when an older server sends none', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access' }));

    await expect(exchangeAuthCode(BASE_URL, 'code')).resolves.toEqual({
      accessToken: 'access',
      refreshToken: null,
    });
  });
});

describe('refreshAuthTokens', () => {
  it('posts the refresh token and returns the rotated tokens', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ token: 'access', refreshToken: 'refresh' }));

    await expect(refreshAuthTokens(BASE_URL, 'old-refresh')).resolves.toEqual(TOKENS);
    expectPost('/auth/refresh', { refreshToken: 'old-refresh' });
  });

  it('fails with status 401 when the refresh token is no longer valid', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { message: '유효하지 않거나 만료된 refresh token입니다. 다시 로그인해주세요.' },
        401,
      ),
    );

    await expect(refreshAuthTokens(BASE_URL, 'old-refresh')).rejects.toMatchObject({ status: 401 });
  });

  it('fails without a status on a network error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    const error = await catchAuthError(refreshAuthTokens(BASE_URL, 'old-refresh'));

    expect(error.status).toBeUndefined();
  });
});

describe('revokeRefreshToken', () => {
  it('posts the refresh token to the logout endpoint', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(revokeRefreshToken(BASE_URL, 'refresh')).resolves.toBeUndefined();
    expectPost('/auth/logout', { refreshToken: 'refresh' });
  });
});
