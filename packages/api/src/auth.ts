import {
  type AdminEmailSignUpRequest,
  type EmailLoginRequest,
  type EmailSignUpRequest,
  type EmailVerificationConfirmRequest,
  type EmailVerificationSendResponse,
  emailVerificationSendResponseSchema,
  tokenResponseSchema,
  type User,
  userSchema,
} from '@taekbae/types';

/** 학생·선생님 로그인(`/auth/login`)에서 쓸 수 있는 방식 */
export type ClientOAuthProvider = 'google' | 'datagsm';

/** 관리자 로그인(`/auth/admin/login`)에서 쓸 수 있는 방식. Apple 은 서버가 관리자 로그인에만 연다. */
export type OAuthProvider = ClientOAuthProvider | 'apple';

export type OAuthLoginTarget =
  | { audience: 'client'; provider: ClientOAuthProvider; inviteCode?: undefined }
  | {
      audience: 'admin';
      provider: OAuthProvider;
      /** 관리자 첫 등록용 초대 코드. 비어 있으면 보내지 않는다. */
      inviteCode?: string;
    };

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** 실패 응답 본문의 `message`(비어 있지 않을 때만). 서버가 사용자용으로 쓴 사유 문구다. */
    readonly serverMessage?: string,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export function resolveApiBaseUrl(apiUrl: string | undefined): string {
  const trimmed = apiUrl?.trim().replace(/\/+$/, '');

  if (!trimmed) {
    throw new AuthError('EXPO_PUBLIC_API_URL 환경 변수를 설정해야 합니다.');
  }

  if (!/^https?:\/\/[^/\s]+/.test(trimmed)) {
    throw new AuthError('EXPO_PUBLIC_API_URL 값이 올바른 URL이 아닙니다.');
  }

  return trimmed;
}

export function buildOAuthLoginUrl(baseUrl: string, target: OAuthLoginTarget): string {
  const path = target.audience === 'admin' ? '/auth/admin/login' : '/auth/login';
  const url = `${baseUrl}${path}?provider=${encodeURIComponent(target.provider)}`;
  return target.inviteCode ? `${url}&inviteCode=${encodeURIComponent(target.inviteCode)}` : url;
}

/**
 * 앱 설정(`Constants.expoConfig.scheme`)에서 OAuth 콜백을 받을 딥링크 scheme 을 고른다.
 * 읽을 수 없으면 fallback 을 쓰되, dev·preview 빌드에서는 로그인이 안 되는 원인이 되므로 로그를 남긴다.
 */
export function resolveAppScheme(
  configScheme: string | string[] | undefined,
  fallbackScheme: string,
): string {
  const scheme = Array.isArray(configScheme) ? configScheme[0] : configScheme;

  if (!scheme) {
    console.warn(`앱 설정에서 scheme 을 읽지 못해 '${fallbackScheme}' 로 로그인 콜백을 받습니다.`);
    return fallbackScheme;
  }

  return scheme;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new AuthError('인증 서버가 올바르지 않은 응답을 반환했습니다.', response.status);
  }
}

/** 로그인·재발급으로 받은 토큰. 서버가 refresh token 을 주지 않으면(구버전) `refreshToken` 은 null. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string | null;
}

async function readAuthTokens(response: Response): Promise<AuthTokens> {
  const parsed = tokenResponseSchema.safeParse(await readJson(response));

  if (!parsed.success) {
    throw new AuthError('인증 서버 응답 형식이 올바르지 않습니다.', response.status);
  }

  return { accessToken: parsed.data.token, refreshToken: parsed.data.refreshToken ?? null };
}

export async function exchangeAuthCode(baseUrl: string, code: string): Promise<AuthTokens> {
  const response = await fetch(`${baseUrl}/auth/token?code=${encodeURIComponent(code)}`);

  if (!response.ok) {
    throw new AuthError(
      response.status === 401
        ? '로그인 코드가 만료되었습니다. 다시 로그인해 주세요.'
        : `로그인 토큰 발급에 실패했습니다. (HTTP ${response.status})`,
      response.status,
    );
  }

  return readAuthTokens(response);
}

/** 실패 응답 본문의 `message`. 검증 오류 등 사유 문구가 없는 응답이면 undefined. */
async function readServerMessage(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null || !('message' in body)) return undefined;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    return message || undefined;
  } catch {
    return undefined;
  }
}

/**
 * 로그인 전 요청(이메일 인증·로그인·가입). axios 인스턴스는 401 에 로그아웃 처리를 끼워 넣어 `fetch` 로 보낸다.
 * 실패하면 상태 코드와 서버 사유 문구를 담은 `AuthError` 를 던진다 — 화면 문구는 앱이 상태 코드로 고른다.
 */
async function postAuthJson(baseUrl: string, path: string, body: object): Promise<Response> {
  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthError('네트워크 오류가 발생했습니다.');
  }

  if (!response.ok) {
    const serverMessage = await readServerMessage(response);
    throw new AuthError(
      serverMessage ?? `요청을 처리하지 못했습니다. (HTTP ${response.status})`,
      response.status,
      serverMessage,
    );
  }

  return response;
}

/** 가입용 이메일 인증번호를 보낸다(`POST /auth/email/verification`). */
export async function sendEmailVerification(
  baseUrl: string,
  email: string,
): Promise<EmailVerificationSendResponse> {
  const response = await postAuthJson(baseUrl, '/auth/email/verification', { email });
  const parsed = emailVerificationSendResponseSchema.safeParse(await readJson(response));

  if (!parsed.success) {
    throw new AuthError('인증 서버 응답 형식이 올바르지 않습니다.', response.status);
  }

  return parsed.data;
}

/** 받은 인증번호를 확인한다(`POST /auth/email/verification/confirm`, 204). 확인 후 30분 안에 가입해야 한다. */
export async function confirmEmailVerification(
  baseUrl: string,
  request: EmailVerificationConfirmRequest,
): Promise<void> {
  await postAuthJson(baseUrl, '/auth/email/verification/confirm', request);
}

/** 학생·선생님 이메일 가입(`POST /auth/email/signup`). 토큰을 돌려준다. */
export async function signUpWithEmail(
  baseUrl: string,
  request: EmailSignUpRequest,
): Promise<AuthTokens> {
  return readAuthTokens(await postAuthJson(baseUrl, '/auth/email/signup', request));
}

/** 이메일 로그인. 관리자 앱은 ADMIN 계정만 받는 `/auth/email/admin/login` 을 쓴다. 토큰을 돌려준다. */
export async function loginWithEmail(
  baseUrl: string,
  request: EmailLoginRequest,
  audience: 'client' | 'admin',
): Promise<AuthTokens> {
  const path = audience === 'admin' ? '/auth/email/admin/login' : '/auth/email/login';
  return readAuthTokens(await postAuthJson(baseUrl, path, request));
}

/** 관리자 이메일 가입(`POST /auth/email/admin/signup`). 토큰을 돌려준다. */
export async function signUpAdminWithEmail(
  baseUrl: string,
  request: AdminEmailSignUpRequest,
): Promise<AuthTokens> {
  return readAuthTokens(await postAuthJson(baseUrl, '/auth/email/admin/signup', request));
}

/**
 * refresh token 으로 새 토큰을 받는다(`POST /auth/refresh`). 서버가 매번 refresh token 을 바꾸므로 받은 값으로 교체 저장해야 한다.
 * 폐기된 토큰을 30초 뒤 다시 보내면 서버가 그 로그인 전체를 폐기한다 — 동시에 하나만 보내야 한다.
 * 401 이면(만료·폐기·재사용) 다시 로그인해야 한다.
 */
export async function refreshAuthTokens(
  baseUrl: string,
  refreshToken: string,
): Promise<AuthTokens> {
  return readAuthTokens(await postAuthJson(baseUrl, '/auth/refresh', { refreshToken }));
}

/** 이 기기의 로그인을 끝낸다(`POST /auth/logout`, 204, 멱등). 서버가 이 refresh token 의 로그인을 폐기한다. */
export async function revokeRefreshToken(baseUrl: string, refreshToken: string): Promise<void> {
  await postAuthJson(baseUrl, '/auth/logout', { refreshToken });
}

export async function fetchCurrentUser(baseUrl: string, accessToken: string): Promise<User> {
  const response = await fetch(`${baseUrl}/api/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new AuthError(
      `사용자 정보를 가져오지 못했습니다. (HTTP ${response.status})`,
      response.status,
    );
  }

  const parsed = userSchema.safeParse(await readJson(response));

  if (!parsed.success) {
    throw new AuthError('사용자 정보 응답 형식이 올바르지 않습니다.', response.status);
  }

  return parsed.data;
}

function readTokenClaims(token: string): Record<string, unknown> | null {
  const payload = token.split('.')[1];

  if (!payload) {
    return null;
  }

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims: unknown = JSON.parse(atob(padded));
    return typeof claims === 'object' && claims !== null
      ? (claims as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * 방금 받은 토큰의 만료 시각(ms, **기기 시계 기준**). 백엔드는 만료 시각을 따로 내려주지 않아 JWT 로 판단한다.
 * - `iat`·`exp` 가 있으면 받은 시각 + 유효 기간(`exp - iat`). 기기 시계가 서버와 달라도 유효 기간만큼 쓴다 —
 *   `exp` 를 그대로 기기 시계와 비교하면 시계가 앞선 기기에서는 받자마자 만료로 보여 재발급이 끝없이 반복된다.
 * - `iat` 가 없으면 `exp` 그대로.
 * 서명은 서버만 검증할 수 있다 — 여기서 읽은 값은 만료된 토큰을 미리 버리는 용도로만 쓴다.
 * 받은 직후에만 부른다. 저장된 세션은 이때 계산한 값을 저장해 두고 그 값으로 만료를 판단한다.
 */
export function readTokenExpiresAt(token: string, receivedAt: number = Date.now()): number | null {
  const claims = readTokenClaims(token);
  const { exp, iat } = claims ?? {};

  if (typeof exp !== 'number') {
    return null;
  }

  return typeof iat === 'number' && exp > iat ? receivedAt + (exp - iat) * 1000 : exp * 1000;
}

// setTimeout 은 32비트 정수 밀리초까지만 받는다.
const MAX_TIMER_DELAY = 2 ** 31 - 1;

export interface ExpiryTimer {
  schedule: (expiresAt: number) => void;
  cancel: () => void;
}

/**
 * `expiresAt`(ms) 이 되면 `onExpire` 를 부르는 타이머. 다시 schedule 하면 이전 예약은 취소된다.
 * 남은 시간이 setTimeout 한도를 넘으면 중간에 깨어나 다시 건다.
 */
export function createExpiryTimer(onExpire: () => void): ExpiryTimer {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = (expiresAt: number) => {
    cancel();
    timer = setTimeout(
      () => {
        timer = null;
        if (Date.now() < expiresAt) {
          schedule(expiresAt);
        } else {
          onExpire();
        }
      },
      Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMER_DELAY),
    );
  };

  return { schedule, cancel };
}
