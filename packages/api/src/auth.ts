import {
  type AdminEmailSignUpRequest,
  type EmailLoginRequest,
  type EmailSignUpRequest,
  type EmailVerificationConfirmResponse,
  emailVerificationConfirmResponseSchema,
  type EmailVerificationSendResponse,
  emailVerificationSendResponseSchema,
  type TokenResponse,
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

export async function exchangeAuthCodeForTokens(
  baseUrl: string,
  code: string,
): Promise<TokenResponse> {
  const response = await fetch(`${baseUrl}/auth/token?code=${encodeURIComponent(code)}`);

  if (!response.ok) {
    throw new AuthError(
      response.status === 401
        ? '로그인 코드가 만료되었습니다. 다시 로그인해 주세요.'
        : `로그인 토큰 발급에 실패했습니다. (HTTP ${response.status})`,
      response.status,
    );
  }

  return parseTokenResponse(response);
}

/** 액세스 토큰만 필요한 곳(관리자 앱)에서 쓴다. */
export async function exchangeAuthCode(baseUrl: string, code: string): Promise<string> {
  return (await exchangeAuthCodeForTokens(baseUrl, code)).token;
}

async function parseTokenResponse(response: Response): Promise<TokenResponse> {
  const parsed = tokenResponseSchema.safeParse(await readJson(response));

  if (!parsed.success) {
    throw new AuthError('인증 서버 응답 형식이 올바르지 않습니다.', response.status);
  }

  return parsed.data;
}

/** 서버가 본문 `message` 로 준 사유. 검증 오류 등 문구 없이 오는 응답이면 undefined. */
async function readServerMessage(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null) return undefined;
    const { message } = body as Record<string, unknown>;
    return typeof message === 'string' && message.trim() ? message : undefined;
  } catch {
    return undefined;
  }
}

/** axios 클라이언트와 같은 요청 제한 시간. 앱 시작 때 토큰 재발급이 걸려도 스플래시가 끝없이 남지 않게. */
const AUTH_REQUEST_TIMEOUT_MS = 10_000;

/** 로그인 전 요청. 네트워크 오류·시간 초과는 status 없는 `AuthError` 로 바꾼다 — 인증 실패(401)와 구분해야 한다. */
async function postJson(baseUrl: string, path: string, body: unknown): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new AuthError('네트워크 오류가 발생했습니다. 연결 상태를 확인해 주세요.');
  } finally {
    clearTimeout(timer);
  }
}

/** 실패 응답을 `AuthError` 로 바꾼다. 서버 문구가 있으면 그것을, 없으면 상태 코드별 기본 문구를 쓴다. */
async function toAuthError(
  response: Response,
  fallback: Partial<Record<number, string>> & { default: string },
): Promise<AuthError> {
  const message =
    (await readServerMessage(response)) ?? fallback[response.status] ?? fallback.default;
  return new AuthError(message, response.status);
}

/** `POST /auth/email/verification` — 회원가입 인증번호를 메일로 보낸다. */
export async function sendEmailVerificationCode(
  baseUrl: string,
  email: string,
): Promise<EmailVerificationSendResponse> {
  const response = await postJson(baseUrl, '/auth/email/verification', { email });

  if (!response.ok) {
    throw await toAuthError(response, {
      409: '이미 가입된 이메일입니다.',
      429: '잠시 후 다시 시도해 주세요.',
      default: `인증번호를 보내지 못했습니다. (HTTP ${response.status})`,
    });
  }

  const parsed = emailVerificationSendResponseSchema.safeParse(await readJson(response));
  if (!parsed.success) {
    throw new AuthError('인증 서버 응답 형식이 올바르지 않습니다.', response.status);
  }
  return parsed.data;
}

/**
 * `POST /auth/email/verification/confirm` — 메일로 받은 인증번호를 확인한다.
 * 맞으면 가입할 때 함께 보내야 하는 일회용 토큰을 받는다.
 */
export async function confirmEmailVerificationCode(
  baseUrl: string,
  email: string,
  code: string,
): Promise<EmailVerificationConfirmResponse> {
  const response = await postJson(baseUrl, '/auth/email/verification/confirm', { email, code });

  if (!response.ok) {
    throw await toAuthError(response, {
      400: '인증번호가 올바르지 않습니다.',
      default: `인증번호를 확인하지 못했습니다. (HTTP ${response.status})`,
    });
  }

  const parsed = emailVerificationConfirmResponseSchema.safeParse(await readJson(response));
  if (!parsed.success) {
    throw new AuthError('인증 서버 응답 형식이 올바르지 않습니다.', response.status);
  }
  return parsed.data;
}

/** `POST /auth/email/signup` — 이메일 인증을 마친 뒤 가입하고 토큰을 받는다. */
export async function signUpWithEmail(
  baseUrl: string,
  request: EmailSignUpRequest,
): Promise<TokenResponse> {
  const response = await postJson(baseUrl, '/auth/email/signup', request);

  if (!response.ok) {
    // 입력값 검증 오류(400)·중복(409)은 서버가 사유 문구를 보내지 않는다.
    throw await toAuthError(response, {
      400: '입력한 내용을 다시 확인해 주세요.',
      409: '이미 가입된 이메일입니다.',
      default: `회원가입에 실패했습니다. (HTTP ${response.status})`,
    });
  }

  return parseTokenResponse(response);
}

/** `POST /auth/email/login` — 이메일·비밀번호로 로그인한다. */
export async function loginWithEmailPassword(
  baseUrl: string,
  request: EmailLoginRequest,
): Promise<TokenResponse> {
  const response = await postJson(baseUrl, '/auth/email/login', request);

  if (!response.ok) {
    // 401 은 서버가 사유 문구를 보내지 않는다. 소셜 가입 계정도 같은 401 이다.
    throw await toAuthError(response, {
      400: '올바른 이메일 형식이 아닙니다.',
      401: '이메일 또는 비밀번호가 올바르지 않습니다. DataGSM으로 가입했다면 DataGSM으로 로그인해 주세요.',
      default: `로그인에 실패했습니다. (HTTP ${response.status})`,
    });
  }

  return parseTokenResponse(response);
}

/**
 * `POST /auth/email/admin/login` — 관리자 앱 이메일 로그인. 이미 관리자인 이메일 가입 계정만 로그인된다.
 * 초대 코드는 받지 않는다 — 처음 등록은 `signUpAdminWithEmail` 로 한다.
 */
export async function loginAdminWithEmailPassword(
  baseUrl: string,
  request: EmailLoginRequest,
): Promise<TokenResponse> {
  const response = await postJson(baseUrl, '/auth/email/admin/login', request);

  if (!response.ok) {
    // 서버가 사유 문구를 보내지 않는다. 소셜 가입 계정도 같은 401 이다.
    throw await toAuthError(response, {
      400: '올바른 이메일 형식이 아닙니다.',
      401: '이메일 또는 비밀번호가 올바르지 않습니다. 소셜 계정으로 가입했다면 그 방법으로 로그인해 주세요.',
      403: '관리자 계정이 아닙니다.',
      default: `로그인에 실패했습니다. (HTTP ${response.status})`,
    });
  }

  return parseTokenResponse(response);
}

/**
 * `POST /auth/email/admin/signup` — 초대 코드로 이메일 관리자 계정을 만들거나, 이미 이메일로 가입한 계정을 관리자로 올린다.
 * 이미 관리자인 계정은 비밀번호만 맞으면 토큰을 받는다(초대 코드는 쓰이지 않는다).
 */
export async function signUpAdminWithEmail(
  baseUrl: string,
  request: AdminEmailSignUpRequest,
): Promise<TokenResponse> {
  const response = await postJson(baseUrl, '/auth/email/admin/signup', request);

  if (!response.ok) {
    // 초대 코드 오류(400)만 서버가 `message` 를 보낸다. 나머지는 상태 코드로 사유를 고른다.
    throw await toAuthError(response, {
      400: '입력한 내용을 다시 확인해 주세요.',
      401: '이미 이메일로 가입한 계정입니다. 그 계정의 비밀번호를 입력해 주세요.',
      403: '초대 코드를 입력해 주세요.',
      409: '소셜 계정으로 가입한 이메일입니다. 초대 코드 화면에서 그 소셜 로그인으로 등록해 주세요.',
      default: `관리자 등록에 실패했습니다. (HTTP ${response.status})`,
    });
  }

  return parseTokenResponse(response);
}

/**
 * `POST /auth/refresh` — refresh token 으로 새 액세스 토큰과 새 refresh token 을 받는다.
 * 받은 refresh token 은 한 번 쓰면 폐기되므로 응답의 새 값으로 바꿔 저장해야 한다.
 * 401 은 다시 로그인해야 한다는 뜻이고, 네트워크 오류는 status 없이 던진다.
 */
export async function refreshAuthTokens(
  baseUrl: string,
  refreshToken: string,
): Promise<TokenResponse> {
  const response = await postJson(baseUrl, '/auth/refresh', { refreshToken });

  if (!response.ok) {
    throw await toAuthError(response, {
      default: `로그인을 연장하지 못했습니다. (HTTP ${response.status})`,
    });
  }

  return parseTokenResponse(response);
}

/** `POST /auth/logout` — 이 기기의 refresh token 을 서버에서 폐기한다. */
export async function revokeRefreshToken(baseUrl: string, refreshToken: string): Promise<void> {
  const response = await postJson(baseUrl, '/auth/logout', { refreshToken });

  if (!response.ok) {
    throw new AuthError(`로그아웃 요청에 실패했습니다. (HTTP ${response.status})`, response.status);
  }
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

/** JWT payload 의 숫자 클레임(초)을 ms 로 읽는다. 없거나 읽을 수 없으면 null. */
function readNumericClaimMs(token: string, claim: 'exp' | 'iat'): number | null {
  const payload = token.split('.')[1];

  if (!payload) {
    return null;
  }

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const claims: unknown = JSON.parse(atob(padded));

    if (typeof claims !== 'object' || claims === null || !(claim in claims)) {
      return null;
    }

    const value = (claims as Record<string, unknown>)[claim];
    return typeof value === 'number' ? value * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * 백엔드는 만료 시각을 따로 내려주지 않으므로 JWT 의 `exp` 로 판단한다.
 * 서명은 서버만 검증할 수 있다 — 여기서 읽은 값은 만료된 토큰을 미리 버리는 용도로만 쓴다.
 */
export function readTokenExpiresAt(token: string): number | null {
  return readNumericClaimMs(token, 'exp');
}

/**
 * 토큰 만료 시각을 이 기기 시계 기준으로 바꾼다. `exp` 는 서버 시계 기준이라, 기기 시계가 빠르면 방금 받은 토큰도
 * 만료된 것으로 보인다. 그래서 받은 시각에 토큰 수명(`exp - iat`)을 더한다. `iat` 이 없으면 `exp` 를 그대로 쓴다.
 *
 * @param receivedAt 토큰을 받은 기기 시각(ms)
 */
export function readTokenLocalExpiresAt(token: string, receivedAt = Date.now()): number | null {
  const expiresAt = readNumericClaimMs(token, 'exp');
  if (expiresAt === null) return null;
  const issuedAt = readNumericClaimMs(token, 'iat');
  if (issuedAt === null || issuedAt > expiresAt) return expiresAt;
  return receivedAt + (expiresAt - issuedAt);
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
