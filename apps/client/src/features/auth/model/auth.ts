import {
  ApiError,
  AuthError,
  type AuthTokens,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCode,
  fetchCurrentUser,
  loginWithEmail as requestEmailLogin,
  readTokenExpiresAt,
  refreshAuthTokens,
  resolveApiBaseUrl,
  revokeRefreshToken,
  signUpWithEmail as requestEmailSignUp,
  withdrawCurrentUser,
} from '@taekbae/api';
import type { EmailLoginRequest, EmailSignUpRequest } from '@taekbae/types';

import { appUserSchema } from '@/entities/user';

import { requestDataGsmAuthCode } from '../api/oauth-login';
import {
  type AppSession,
  clearStoredAppSession,
  readStoredAppSession,
  storeAppSession,
} from '../api/session-storage';
import { useAuthStore } from './auth-store';
import { type EmailAuthAction, toEmailAuthErrorMessage } from './email-auth-error';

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

/** 정리 작업을 기다리지 않고 시작만 한다. 실패해도 로그아웃에는 영향이 없다. */
function startLogoutCleanup(session: AppSession | null): void {
  if (!session || !logoutCleanup) return;
  logoutCleanup(session.accessToken).catch(() => {
    // 실패해도 로그아웃은 이미 끝났다.
  });
}

/**
 * 로그아웃한 세션의 서버 쪽 정리(푸시 토큰 해제 → refresh token 폐기). 화면 전환은 기다리지 않는다.
 * 액세스 토큰이 만료됐고 refresh token 이 있으면 먼저 재발급해 새 액세스 토큰으로 정리한다 — 만료된 토큰으로는
 * 푸시 토큰 해제가 401 이 나 이 기기로 이전 계정 알림이 계속 간다. 재발급에 실패하면 원래 토큰으로 시도한다.
 * `refreshTokenRejected`: 서버가 refresh token 을 이미 거절한 로그아웃 — 재발급·폐기를 하지 않는다.
 */
function startSignOutTasks(session: AppSession | null, refreshTokenRejected: boolean): void {
  if (!session) return;
  const { refreshToken } = session;

  if (refreshTokenRejected || !refreshToken) {
    startLogoutCleanup(session);
    return;
  }

  if (session.expiresAt > Date.now() || !logoutCleanup) {
    startLogoutCleanup(session);
    startRefreshTokenRevoke(refreshToken);
    return;
  }

  void (async () => {
    let cleanupSession = session;
    let tokenToRevoke: string | null = refreshToken;
    try {
      const tokens = await refreshAuthTokens(getApiBaseUrl(), refreshToken);
      cleanupSession = { ...session, accessToken: tokens.accessToken };
      tokenToRevoke = tokens.refreshToken;
    } catch {
      // 재발급하지 못해도 정리는 시도한다.
    }
    startLogoutCleanup(cleanupSession);
    startRefreshTokenRevoke(tokenToRevoke);
  })();
}

function getErrorMessage(error: unknown): string {
  return error instanceof AuthError
    ? error.message
    : '로그인 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

const LOGOUT_ERROR_MESSAGE = '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 액세스 토큰이 만료되기 이만큼 전에 미리 재발급한다. */
const REFRESH_LEAD_MS = 60_000;

// 만료 타이머. refresh token 이 있으면 만료 조금 전에 재발급하고, 없으면(예전 세션·구버전 서버) 만료 시각에 로그아웃해
// 가드가 로그인 화면으로 보내게 한다. 저장소를 다시 읽지 않고 메모리 세션만 보므로 로그아웃과 경합하지 않는다.
const sessionExpiry = createExpiryTimer(() => {
  if (currentSession?.refreshToken) {
    // 네트워크 실패면 세션을 그대로 두고, 다음 API 요청이 만료를 보고 다시 재발급한다.
    refreshAppAccessToken().catch(() => {});
  } else {
    void logout().catch(() => {});
  }
});

/** 갓 재발급한 뒤 다음 재발급까지 최소 간격. 유효 기간이 아주 짧은 토큰이 와도 재발급이 연달아 일어나지 않게 한다. */
const MIN_REFRESH_INTERVAL_MS = 30_000;

function scheduleSessionExpiry(session: AppSession, { afterRefresh = false } = {}): void {
  if (!session.refreshToken) {
    sessionExpiry.schedule(session.expiresAt);
    return;
  }
  const refreshAt = session.expiresAt - REFRESH_LEAD_MS;
  sessionExpiry.schedule(
    afterRefresh ? Math.max(refreshAt, Date.now() + MIN_REFRESH_INTERVAL_MS) : refreshAt,
  );
}

function getApiBaseUrl(): string {
  return resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
}

/** 세션 값. refresh token 이 없으면 키를 넣지 않는다(예전 저장 형식과 같게). */
function buildSession(
  accessToken: string,
  expiresAt: number,
  user: AppSession['user'],
  refreshToken: string | null | undefined,
): AppSession {
  return refreshToken
    ? { accessToken, expiresAt, user, refreshToken }
    : { accessToken, expiresAt, user };
}

/** 발급받은 토큰으로 사용자를 확인하고 세션을 저장한다. 로그인 방식(DataGSM·이메일)과 상관없이 같다. */
async function createSessionFromToken(baseUrl: string, tokens: AuthTokens): Promise<AppSession> {
  const { accessToken } = tokens;
  const expiresAt = readTokenExpiresAt(accessToken);

  if (expiresAt === null) {
    throw new AuthError('인증 서버가 올바르지 않은 토큰을 반환했습니다.');
  }

  const user = appUserSchema.safeParse(await fetchCurrentUser(baseUrl, accessToken));

  if (!user.success) {
    throw new AuthError('학생·선생님 계정으로만 로그인할 수 있습니다.');
  }

  const session = buildSession(accessToken, expiresAt, user.data, tokens.refreshToken);
  await storeAppSession(session);
  currentSession = session;
  return session;
}

async function createSession(code: string): Promise<AppSession> {
  const baseUrl = getApiBaseUrl();
  return createSessionFromToken(baseUrl, await exchangeAuthCode(baseUrl, code));
}

/** 재발급 진행 중인 요청. 동시에 여러 번 불려도 서버에는 하나만 보낸다(폐기된 토큰 재사용은 탈취로 처리된다). */
let refreshInFlight: Promise<string | null> | null = null;

/**
 * refresh token 으로 액세스 토큰을 재발급하고 세션(액세스·만료·refresh)을 교체 저장한다. 새 액세스 토큰을 돌려준다.
 * - 진행 중이면 같은 결과를 기다린다(single-flight).
 * - 다시 로그인해야 하면(refresh token 없음·서버 401) 로그아웃하고 null.
 * - 네트워크 실패 등 결과를 모르면 세션을 그대로 두고 에러를 던진다 — 오프라인에서 로그아웃되지 않게.
 */
export function refreshAppAccessToken(): Promise<string | null> {
  refreshInFlight ??= refreshSession().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function refreshSession(): Promise<string | null> {
  const session = currentSession;
  if (!session?.refreshToken) return null;

  const baseUrl = getApiBaseUrl();
  let tokens: AuthTokens;
  try {
    tokens = await refreshAuthTokens(baseUrl, session.refreshToken);
  } catch (error) {
    if (!(error instanceof AuthError && error.status === 401)) throw error;
    // 만료·폐기·재사용된 refresh token — 다시 로그인해야 한다. 그 사이 다른 세션으로 바뀌었으면 건드리지 않는다.
    if (currentSession === session) await signOut(true).catch(() => {});
    return null;
  }

  // 기다리는 사이 로그아웃·재로그인했으면 받은 토큰은 쓰지 않고 폐기한다.
  if (currentSession !== session) {
    startRefreshTokenRevoke(tokens.refreshToken);
    return currentSession?.accessToken ?? null;
  }

  const expiresAt = readTokenExpiresAt(tokens.accessToken);
  if (expiresAt === null) {
    throw new AuthError('인증 서버가 올바르지 않은 토큰을 반환했습니다.');
  }

  const next = buildSession(tokens.accessToken, expiresAt, session.user, tokens.refreshToken);
  currentSession = next;
  scheduleSessionExpiry(next, { afterRefresh: true });
  try {
    await storeAppSession(next);
  } catch {
    // 메모리 세션은 이미 바뀌어 이번 실행은 그대로 동작한다. 저장된 예전 refresh token 은 다음 실행 때 401 이 나 다시 로그인한다.
  }
  return next.accessToken;
}

/** 로그아웃한 refresh token 을 서버에서 폐기한다. 기다리지 않고, 실패해도 로그아웃에는 영향이 없다. */
function startRefreshTokenRevoke(refreshToken: string | null | undefined): void {
  if (!refreshToken) return;
  try {
    revokeRefreshToken(getApiBaseUrl(), refreshToken).catch(() => {});
  } catch {
    // API 주소를 읽지 못하면 폐기 요청을 보내지 않는다. 서버의 refresh token 은 30일 뒤 만료된다.
  }
}

async function restoreSession(): Promise<AppSession | null> {
  try {
    const session = await readStoredAppSession();

    // 액세스 토큰이 만료돼도 refresh token 이 있으면 로그인 상태로 두고, 재발급은 타이머·첫 요청에서 한다.
    if (!session || (session.expiresAt <= Date.now() && !session.refreshToken)) {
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
    useAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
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

    const session = await createSession(code);
    useAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
    return true;
  } catch (error) {
    useAuthStore.setState({ status, user, error: getErrorMessage(error) });
    throw error;
  }
}

/**
 * 이메일 로그인·가입 공통 흐름. 성공하면 스토어에 사용자를 넣어 가드가 약관·홈으로 보내게 한다.
 * 실패 문구는 화면이 직접 보여 준다 — DataGSM 로그인 화면 문구(store.error)와 섞이지 않게 store.error 는 건드리지 않는다.
 */
async function startEmailSession(
  action: EmailAuthAction,
  requestToken: (baseUrl: string) => Promise<AuthTokens>,
): Promise<void> {
  const { status, user } = useAuthStore.getState();
  useAuthStore.getState().setStatus('loading');

  try {
    const baseUrl = getApiBaseUrl();
    const session = await createSessionFromToken(baseUrl, await requestToken(baseUrl));
    useAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
  } catch (error) {
    useAuthStore.setState({ status, user });
    throw new AuthError(
      toEmailAuthErrorMessage(error, action),
      error instanceof AuthError ? error.status : undefined,
      error instanceof AuthError ? error.serverMessage : undefined,
    );
  }
}

/** 이메일로 가입한 학생·선생님 계정 로그인. 실패하면 사용자용 문구를 담은 `AuthError` 를 던진다. */
export async function loginWithEmail(values: EmailLoginRequest): Promise<void> {
  const request = { email: values.email.trim(), password: values.password };
  await startEmailSession('login', (baseUrl) => requestEmailLogin(baseUrl, request, 'client'));
}

/**
 * 이메일 인증을 마친 뒤 학생·선생님 계정을 만들고 바로 로그인한다. 선생님은 학번을 보내지 않는다.
 * 실패하면 사용자용 문구를 담은 `AuthError` 를 던진다.
 */
export async function signUpWithEmail(values: EmailSignUpRequest): Promise<void> {
  const request: EmailSignUpRequest = {
    email: values.email.trim(),
    password: values.password,
    name: values.name.trim(),
    role: values.role,
    ...(values.role === 'STUDENT' && values.studentNumber
      ? { studentNumber: values.studentNumber.trim() }
      : {}),
  };
  await startEmailSession('signUp', (baseUrl) => requestEmailSignUp(baseUrl, request));
}

export async function initializeAuthSession(): Promise<void> {
  useAuthStore.getState().setStatus('initializing');
  await restoreSession();
}

export async function getAppAccessToken(): Promise<string | null> {
  const session = await restoreSession();
  return session ? readAppAccessToken() : null;
}

/**
 * API 요청마다 불린다 — 메모리의 세션만 읽는다.
 * 만료됐으면 refresh token 으로 재발급한 토큰을 쓴다. 재발급할 수 없으면 토큰 없이 요청을 보내지 않도록
 * 로그인 만료 에러를 던진다(API 클라이언트가 onUnauthorized 를 부른다). 재발급 결과를 모르면(네트워크) 그 에러를 던진다.
 */
export async function readAppAccessToken(): Promise<string | null> {
  if (currentSession === null) return null;
  if (currentSession.expiresAt > Date.now()) return currentSession.accessToken;
  if (!currentSession.refreshToken) throw createSessionExpiredError();
  const token = await refreshAppAccessToken();
  if (token === null) throw createSessionExpiredError();
  return token;
}

export async function logout(): Promise<void> {
  await signOut(false);
}

async function signOut(refreshTokenRejected: boolean): Promise<void> {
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
      scheduleSessionExpiry(session);
      useAuthStore.getState().setError(LOGOUT_ERROR_MESSAGE);
      throw error;
    }
  }

  useAuthStore.getState().clear();
  // 토큰은 위에서 잡아 뒀으니 세션을 지운 뒤에 시작해도 된다.
  startSignOutTasks(session, refreshTokenRejected);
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
