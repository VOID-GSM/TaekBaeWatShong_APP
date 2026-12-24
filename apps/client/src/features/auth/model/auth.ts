import {
  ApiError,
  AuthError,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCodeForTokens,
  fetchCurrentUser,
  loginWithEmailPassword,
  readTokenLocalExpiresAt,
  refreshAuthTokens,
  resolveApiBaseUrl,
  revokeRefreshToken,
  signUpWithEmail as requestEmailSignUp,
  withdrawCurrentUser,
} from '@taekbae/api';
import type { EmailSignUpRequest, TokenResponse } from '@taekbae/types';

import { appUserSchema } from '@/entities/user';

import { requestDataGsmAuthCode } from '../api/oauth-login';
import {
  type AppSession,
  clearStoredAppSession,
  readStoredAppSession,
  storeAppSession,
} from '../api/session-storage';
import { useAuthStore } from './auth-store';

/**
 * 메모리에 올려 둔 현재 세션. API 요청마다 SecureStore 를 읽지 않도록 로그인·복원·로그아웃 때만 갱신한다.
 */
let currentSession: AppSession | null = null;

/**
 * 로그아웃할 때 할 정리 작업(예: 이 기기의 푸시 토큰 삭제). 로그아웃한 세션의 액세스 토큰을 넘긴다 — 만료됐을 수 있다.
 * 다른 기능(feature)을 직접 import 하지 않도록 앱 계층(app/providers)에서 주입한다.
 * 로그아웃은 이 작업을 기다리지 않는다 — 네트워크가 느려도 화면이 바로 로그인으로 넘어가게.
 */
type LogoutCleanup = (accessToken: string) => Promise<void>;
let logoutCleanup: LogoutCleanup | null = null;

export function setLogoutCleanup(cleanup: LogoutCleanup | null): void {
  logoutCleanup = cleanup;
}

/**
 * 정리 작업을 기다리지 않고 시작만 한다. 실패해도 로그아웃에는 영향이 없다.
 * 서버의 refresh token 도 함께 폐기한다 — 기기에서 지운 토큰이 서버에 30일 동안 살아 있지 않게.
 */
function startLogoutCleanup(session: AppSession | null): void {
  if (!session) return;
  logoutCleanup?.(session.accessToken).catch(() => {
    // 실패해도 로그아웃은 이미 끝났다.
  });
  if (session.refreshToken) {
    try {
      const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
      revokeRefreshToken(baseUrl, session.refreshToken).catch(() => {});
    } catch {
      // API 주소가 없으면 폐기할 수 없다. 토큰은 서버에서 만료된다.
    }
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof AuthError
    ? error.message
    : '로그인 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

const LOGOUT_ERROR_MESSAGE = '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 액세스 토큰이 이만큼 남으면 미리 재발급한다. 요청 도중 만료되지 않게. */
export const REFRESH_MARGIN_MS = 60_000;
/**
 * 네트워크 오류로 재발급하지 못했을 때 다시 시도하기까지의 간격. 서버는 회전된 refresh token 을 30초 안에 다시 낼 때만
 * 받아 준다 — 서버는 회전했는데 응답만 잃은 경우 첫 재시도가 그 안에 끝나도록(요청 제한 10초 + 5초) 짧게 시작해 늘린다.
 */
const REFRESH_RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000] as const;
/** 재발급 예약의 최소 간격. 수명이 아주 짧은 토큰을 받아도 재발급을 쉬지 않고 되풀이하지 않게. */
const MIN_REFRESH_DELAY_MS = 5_000;
/** 연달아 실패한 재발급 횟수. 성공하거나 세션이 바뀌면 0 으로 되돌린다. */
let refreshFailures = 0;

function nextRefreshRetryDelay(): number {
  const delay =
    REFRESH_RETRY_DELAYS_MS[Math.min(refreshFailures, REFRESH_RETRY_DELAYS_MS.length - 1)];
  refreshFailures += 1;
  return delay ?? REFRESH_RETRY_DELAYS_MS[0];
}

// refresh token 이 있으면 만료 직전에 재발급하고, 없으면(예전 세션) 만료 시각에 로그아웃해 가드가 로그인 화면으로 보내게 한다.
// 저장소를 다시 읽지 않고 메모리의 세션만 보므로 로그아웃과 경합하지 않는다.
const sessionExpiry = createExpiryTimer(() => void handleSessionExpiry());

function scheduleExpiry(session: AppSession): void {
  if (!session.refreshToken) {
    sessionExpiry.schedule(session.expiresAt);
    return;
  }
  sessionExpiry.schedule(
    Math.max(session.expiresAt - REFRESH_MARGIN_MS, Date.now() + MIN_REFRESH_DELAY_MS),
  );
}

function needsRefresh(session: AppSession): boolean {
  return session.expiresAt - REFRESH_MARGIN_MS <= Date.now();
}

/** 서버가 refresh token 을 거절했다(만료·폐기·재사용 감지) — 다시 로그인해야 한다. 네트워크 오류와 구분한다. */
function isRefreshRejected(error: unknown): boolean {
  return (
    (error instanceof AuthError || error instanceof ApiError) &&
    (error.status === 400 || error.status === 401)
  );
}

/** 진행 중인 재발급. 동시에 여러 요청이 만료를 만나도 한 번만 보낸다 — refresh token 은 한 번 쓰면 폐기된다. */
let pendingRefresh: Promise<AppSession> | null = null;

function refreshSession(session: AppSession): Promise<AppSession> {
  pendingRefresh ??= (async () => {
    const refreshToken = session.refreshToken;
    if (!refreshToken) throw createSessionExpiredError();

    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
    const tokens = await refreshAuthTokens(baseUrl, refreshToken);
    // 기기 시계 기준으로 계산한다. `exp` 를 그대로 쓰면 시계가 빠른 기기에서 새 토큰도 만료 임박으로 보여 재발급이 반복된다.
    const expiresAt = readTokenLocalExpiresAt(tokens.token);
    if (expiresAt === null) throw createSessionExpiredError();
    // 기다리는 사이 로그아웃했으면 세션을 되살리지 않는다.
    if (currentSession !== session) throw createSessionExpiredError();

    const next: AppSession = {
      accessToken: tokens.token,
      expiresAt,
      user: session.user,
      refreshToken: tokens.refreshToken ?? refreshToken,
    };
    currentSession = next;
    refreshFailures = 0;
    scheduleExpiry(next);
    try {
      await storeAppSession(next);
    } catch {
      // 저장하지 못해도 이번 실행에서는 메모리의 새 토큰으로 계속 쓴다.
      // 다음 실행 때는 이미 폐기된 refresh token 이 읽혀 다시 로그인하게 된다.
    }
    return next;
  })().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function handleSessionExpiry(): Promise<void> {
  const session = currentSession;
  if (!session) return;

  if (!session.refreshToken) {
    await logout().catch(() => {});
    return;
  }

  try {
    await refreshSession(session);
  } catch (error) {
    if (isRefreshRejected(error)) {
      await logout().catch(() => {});
    } else if (currentSession === session) {
      // 오프라인 등 일시적인 실패. 세션은 두고 잠시 뒤 다시 시도한다. 그사이 요청은 readAppAccessToken 이 재발급을 시도한다.
      sessionExpiry.schedule(Date.now() + nextRefreshRetryDelay());
    }
  }
}

/** 로그인 응답(토큰)으로 세션을 만든다. 학생·선생님 계정만 받는다. */
async function createSessionFromTokens(
  baseUrl: string,
  tokens: TokenResponse,
): Promise<AppSession> {
  const accessToken = tokens.token;
  const expiresAt = readTokenLocalExpiresAt(accessToken);

  if (expiresAt === null) {
    throw new AuthError('인증 서버가 올바르지 않은 토큰을 반환했습니다.');
  }

  const user = appUserSchema.safeParse(await fetchCurrentUser(baseUrl, accessToken));

  if (!user.success) {
    throw new AuthError('학생·선생님 계정으로만 로그인할 수 있습니다.');
  }

  const session: AppSession = {
    accessToken,
    expiresAt,
    user: user.data,
    refreshToken: tokens.refreshToken,
  };
  await storeAppSession(session);
  currentSession = session;
  return session;
}

async function createSession(code: string): Promise<AppSession> {
  const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  return createSessionFromTokens(baseUrl, await exchangeAuthCodeForTokens(baseUrl, code));
}

function startSession(session: AppSession): void {
  refreshFailures = 0;
  useAuthStore.getState().setUser(session.user);
  scheduleExpiry(session);
}

async function restoreSession(): Promise<AppSession | null> {
  try {
    const session = await readStoredAppSession();

    if (session?.refreshToken && session.expiresAt <= Date.now()) {
      return await restoreExpiredSession(session);
    }

    if (!session || session.expiresAt <= Date.now()) {
      currentSession = null;
      sessionExpiry.cancel();
      if (session) {
        await clearStoredAppSession();
        // 앱을 꺼 둔 사이 만료된 세션도 로그아웃과 같다. 스플래시를 늦추지 않게 기다리지 않는다.
        startLogoutCleanup(session);
      }
      useAuthStore.getState().clear();
      return null;
    }

    currentSession = session;
    startSession(session);
    return session;
  } catch {
    // 저장소 읽기 실패(예: 기기가 잠겨 Keychain 에 접근할 수 없음)는 일시적일 수 있어 저장값은 남기고 로그아웃 상태로만 둔다.
    // 손상된 저장값은 readStoredAppSession 이 지우고 null 을 돌려준다.
    currentSession = null;
    sessionExpiry.cancel();
    useAuthStore.getState().clear();
    return null;
  }
}

/**
 * 앱을 꺼 둔 사이 액세스 토큰이 만료된 세션. refresh token 으로 재발급해 로그인을 이어 간다.
 * 서버가 거절하면 로그아웃하고, 오프라인이면 저장된 사용자로 일단 들어가 요청 때 다시 재발급한다.
 */
async function restoreExpiredSession(session: AppSession): Promise<AppSession | null> {
  currentSession = session;
  try {
    const next = await refreshSession(session);
    useAuthStore.getState().setUser(next.user);
    return next;
  } catch (error) {
    if (!isRefreshRejected(error)) {
      useAuthStore.getState().setUser(session.user);
      sessionExpiry.schedule(Date.now() + nextRefreshRetryDelay());
      return session;
    }
    currentSession = null;
    sessionExpiry.cancel();
    try {
      await clearStoredAppSession();
    } catch {
      // 다음 실행 때 다시 거절되어 지워진다.
    }
    startLogoutCleanup({ ...session, refreshToken: undefined });
    useAuthStore.getState().clear();
    return null;
  }
}

export async function loginWithDataGsm(): Promise<boolean> {
  const { status, user } = useAuthStore.getState();
  useAuthStore.getState().setStatus('loading');
  useAuthStore.getState().setError(null);

  try {
    const code = await requestDataGsmAuthCode();

    if (code === null) {
      useAuthStore.setState({ status, user });
      return false;
    }

    startSession(await createSession(code));
    return true;
  } catch (error) {
    useAuthStore.setState({ status, user, error: getErrorMessage(error) });
    throw error;
  }
}

/**
 * 이메일·비밀번호 로그인. 실패하면 `AuthError` 를 던지고, 문구는 호출한 화면이 보여 준다
 * (로그인 첫 화면의 DataGSM 오류 문구와 섞이지 않게 스토어의 error 는 쓰지 않는다).
 */
export async function loginWithEmail(email: string, password: string): Promise<void> {
  const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  const tokens = await loginWithEmailPassword(baseUrl, { email, password });
  startSession(await createSessionFromTokens(baseUrl, tokens));
}

/**
 * 서버에는 가입됐지만 이 기기에서 로그인 상태를 만들지 못했다(사용자 정보 조회·저장 실패 등).
 * 다시 가입하면 409 만 돌아오므로, 화면은 가입 실패가 아니라 로그인하라고 안내해야 한다.
 */
export class SignUpCompletedError extends AuthError {
  constructor() {
    super('가입은 완료됐어요. 가입한 이메일로 로그인해 주세요.');
    this.name = 'SignUpCompletedError';
  }
}

/**
 * 이메일 회원가입. 이메일 인증을 마친 뒤에 부른다. 가입되면 바로 로그인 상태가 된다.
 * 가입한 뒤 로그인 상태를 만들지 못하면 받은 refresh token 을 폐기하고 `SignUpCompletedError` 를 던진다.
 */
export async function signUpWithEmail(request: EmailSignUpRequest): Promise<void> {
  const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  const tokens = await requestEmailSignUp(baseUrl, request);
  try {
    startSession(await createSessionFromTokens(baseUrl, tokens));
  } catch {
    // 쓰지 못한 refresh token 이 서버에 30일 동안 살아 있지 않게 폐기한다. 실패해도 안내는 같다.
    if (tokens.refreshToken) revokeRefreshToken(baseUrl, tokens.refreshToken).catch(() => {});
    throw new SignUpCompletedError();
  }
}

export async function initializeAuthSession(): Promise<void> {
  useAuthStore.getState().setStatus('initializing');
  await restoreSession();
}

export async function getAppAccessToken(): Promise<string | null> {
  const session = await restoreSession();
  return session?.accessToken ?? null;
}

/**
 * API 요청마다 불린다 — 메모리의 세션만 읽는다.
 * 만료가 가까우면 refresh token 으로 재발급한 토큰을 준다.
 * 재발급을 서버가 거절했거나 refresh token 이 없는 세션이 만료됐으면 로그인 만료 에러를 던진다(API 클라이언트가 onUnauthorized 를 부른다).
 * 네트워크 오류로 재발급하지 못하면 로그아웃시키지 않고 그 요청만 실패시킨다.
 */
export async function readAppAccessToken(): Promise<string | null> {
  const session = currentSession;
  if (session === null) return null;
  if (!needsRefresh(session)) return session.accessToken;

  if (!session.refreshToken) {
    if (session.expiresAt <= Date.now()) throw createSessionExpiredError();
    return session.accessToken;
  }

  try {
    return (await refreshSession(session)).accessToken;
  } catch (error) {
    if (isRefreshRejected(error)) throw createSessionExpiredError();
    // 아직 만료 전이면 기존 토큰으로 보낸다.
    if (session.expiresAt > Date.now()) return session.accessToken;
    throw new ApiError('네트워크 오류가 발생했습니다.');
  }
}

/**
 * 요청이 401·로그인 리다이렉트를 받았을 때 `configureApi` 가 부른다. 기기 시계가 느려 앱은 아직 유효하다고 본 토큰을
 * 서버가 만료로 본 경우 등이다. 재발급되면 true(원래 요청을 다시 보낸다), 다시 로그인해야 하면 false 를 돌려준다.
 * 네트워크 오류는 그대로 던진다 — 세션은 두고 그 요청만 실패시킨다.
 *
 * @param failedToken 401 을 받은 요청의 토큰. 그사이 다른 요청이 이미 재발급했으면 다시 재발급하지 않는다.
 */
export async function refreshAppAccessToken(failedToken: string | null): Promise<boolean> {
  const session = currentSession;
  if (!session?.refreshToken) return false;
  if (failedToken !== null && failedToken !== session.accessToken) return true;

  try {
    await refreshSession(session);
    return true;
  } catch (error) {
    if (isRefreshRejected(error) || currentSession !== session) return false;
    throw error;
  }
}

export async function logout(): Promise<void> {
  const session = currentSession;
  currentSession = null;
  sessionExpiry.cancel();

  try {
    await clearStoredAppSession();
  } catch (error) {
    // 저장값을 못 지웠으면 세션을 되돌려, 다시 시도할 때까지 앱이 그대로 동작하게 한다.
    // 이미 만료된 세션은 되돌리면 로그아웃이 되풀이되고 다음 실행 때 어차피 버려지므로 그대로 로그아웃시킨다.
    if (session && session.expiresAt > Date.now()) {
      currentSession = session;
      scheduleExpiry(session);
      useAuthStore.getState().setError(LOGOUT_ERROR_MESSAGE);
      throw error;
    }
  }

  useAuthStore.getState().clear();
  // 토큰은 위에서 잡아 뒀으니 세션을 지운 뒤에 시작해도 된다.
  startLogoutCleanup(session);
}

/**
 * 회원 탈퇴. 서버에서 계정을 지운 뒤 이 기기의 세션을 정리해 가드가 로그인 화면으로 보내게 한다.
 * 탈퇴할 수 없으면(409 등) `ApiError` 를 던지고 세션은 그대로 둔다.
 *
 * 로그아웃 정리 작업(푸시 토큰 삭제 요청)은 하지 않는다 — 서버가 탈퇴하면서 이미 지웠고, 이 토큰으로는 401 이 난다.
 */
export async function withdraw(): Promise<void> {
  try {
    await withdrawCurrentUser();
  } catch (error) {
    // 404 는 이미 탈퇴된 계정(탈퇴 요청이 겹쳐 늦게 처리된 쪽)이다 — 성공과 같이 세션을 정리한다.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }

  currentSession = null;
  sessionExpiry.cancel();
  try {
    await clearStoredAppSession();
  } catch {
    // 계정은 이미 지워졌으니 저장값을 못 지워도 로그아웃 상태로 보낸다.
    // 남은 저장값은 다음 실행 때 복원되더라도 첫 요청이 401 이 나 로그아웃된다.
  }
  useAuthStore.getState().clear();
}
