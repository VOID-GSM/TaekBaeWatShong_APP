import {
  ApiError,
  AuthError,
  type AuthTokens,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCode,
  fetchCurrentUser,
  loginWithEmail,
  type OAuthProvider,
  readTokenExpiresAt,
  refreshAuthTokens,
  resolveApiBaseUrl,
  revokeRefreshToken,
  signUpAdminWithEmail as requestAdminEmailSignUp,
  withdrawCurrentUser,
} from '@taekbae/api';
import type { AdminEmailSignUpRequest, EmailLoginRequest } from '@taekbae/types';

import { adminUserSchema, isStaffAdmin } from '@/entities/user';

import { requestOAuthCode } from '../api/oauth-login';
import {
  type AdminSession,
  clearStoredAdminSession,
  readStoredAdminSession,
  storeAdminSession,
} from '../api/session-storage';
import { useAdminAuthStore } from './auth-store';
import { type AdminEmailAuthAction, toAdminEmailAuthErrorMessage } from './email-auth-error';
import { normalizeInviteCode } from './invite-code';

/** API 요청마다 SecureStore 를 읽지 않도록 로그인·복원한 세션을 메모리에 둔다. */
let currentSession: AdminSession | null = null;

function getErrorMessage(error: unknown): string {
  return error instanceof AuthError
    ? error.message
    : '로그인 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

/**
 * 관리자 앱은 학생생활안전부만 쓴다. 택배기사 등 다른 유형의 관리자 계정은 앱을 쓸 일이 없어 로그인을 막는다.
 */
export const STAFF_ONLY_LOGIN_MESSAGE = '학생생활안전부 관리자 계정으로만 로그인할 수 있습니다.';

const LOGOUT_ERROR_MESSAGE = '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 액세스 토큰이 만료되기 이만큼 전에 미리 재발급한다. */
const REFRESH_LEAD_MS = 60_000;

// 만료 타이머. refresh token 이 있으면 만료 조금 전에 재발급하고, 없으면(예전 세션·구버전 서버) 만료 시각에 로그아웃해
// 가드가 로그인 화면으로 보내게 한다. 저장소를 다시 읽지 않고 메모리 세션만 보므로 로그아웃과 경합하지 않는다.
const sessionExpiry = createExpiryTimer(() => {
  if (currentSession?.refreshToken) {
    // 네트워크 실패면 세션을 그대로 두고, 다음 API 요청이 만료를 보고 다시 재발급한다.
    refreshAdminAccessToken().catch(() => {});
  } else {
    void logoutAdmin().catch(() => {});
  }
});

/** 갓 재발급한 뒤 다음 재발급까지 최소 간격. 유효 기간이 아주 짧은 토큰이 와도 재발급이 연달아 일어나지 않게 한다. */
const MIN_REFRESH_INTERVAL_MS = 30_000;

function scheduleSessionExpiry(session: AdminSession, { afterRefresh = false } = {}): void {
  if (!session.refreshToken) {
    sessionExpiry.schedule(session.expiresAt);
    return;
  }
  const refreshAt = session.expiresAt - REFRESH_LEAD_MS;
  sessionExpiry.schedule(
    afterRefresh ? Math.max(refreshAt, Date.now() + MIN_REFRESH_INTERVAL_MS) : refreshAt,
  );
}

/** 세션 값. refresh token 이 없으면 키를 넣지 않는다(예전 저장 형식과 같게). */
function buildSession(
  accessToken: string,
  expiresAt: number,
  user: AdminSession['user'],
  refreshToken: string | null | undefined,
): AdminSession {
  return refreshToken
    ? { accessToken, expiresAt, user, refreshToken }
    : { accessToken, expiresAt, user };
}

function getApiBaseUrl(): string {
  return resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
}

/**
 * 발급받은 액세스 토큰으로 사용자를 확인하고 세션을 저장한다. 로그인 방식(소셜·이메일)과 상관없이 같다.
 * 학생생활안전부 관리자만 통과한다.
 */
async function createSessionFromToken(baseUrl: string, tokens: AuthTokens): Promise<AdminSession> {
  const { accessToken } = tokens;
  const expiresAt = readTokenExpiresAt(accessToken);

  if (expiresAt === null) {
    throw new AuthError('인증 서버가 올바르지 않은 토큰을 반환했습니다.');
  }

  const user = adminUserSchema.safeParse(await fetchCurrentUser(baseUrl, accessToken));

  if (!user.success) {
    throw new AuthError('관리자 계정으로만 로그인할 수 있습니다.');
  }

  if (!isStaffAdmin(user.data)) {
    throw new AuthError(STAFF_ONLY_LOGIN_MESSAGE);
  }

  const session = buildSession(accessToken, expiresAt, user.data, tokens.refreshToken);
  await storeAdminSession(session);
  currentSession = session;
  return session;
}

async function createSession(code: string): Promise<AdminSession> {
  const baseUrl = getApiBaseUrl();
  return createSessionFromToken(baseUrl, await exchangeAuthCode(baseUrl, code));
}

/**
 * 관리자 유형(`adminType`)이 생기기 전에 저장된 세션은 사용자 정보를 다시 받아 채운다. 그 전까지는 유형을 모르는
 * 관리자(학생생활안전부 화면)로 보이고, 실패하면 그대로 둔다 — 다음 앱 실행 때 다시 받는다.
 */
async function refreshSessionUser(session: AdminSession): Promise<void> {
  try {
    const baseUrl = getApiBaseUrl();
    const user = adminUserSchema.safeParse(await fetchCurrentUser(baseUrl, session.accessToken));
    // 그 사이 로그아웃·재로그인했으면 지금 세션을 덮어쓰지 않는다.
    if (!user.success || currentSession !== session) return;
    // 학생생활안전부가 아니면(택배기사 등) 앱을 쓸 수 없어 로그아웃시킨다.
    if (!isStaffAdmin(user.data)) {
      await logoutAdmin().catch(() => {});
      return;
    }

    const refreshed: AdminSession = { ...session, user: user.data };
    currentSession = refreshed;
    useAdminAuthStore.getState().setUser(refreshed.user);
    await storeAdminSession(refreshed);
  } catch {
    // 네트워크 실패 등 — 저장된 세션은 그대로 쓴다.
  }
}

async function restoreSession(): Promise<AdminSession | null> {
  try {
    const session = await readStoredAdminSession();

    // 학생생활안전부가 아닌 관리자(택배기사 등)의 예전 세션도 버린다 — 이제 이 앱을 쓸 수 없다.
    // 액세스 토큰이 만료돼도 refresh token 이 있으면 로그인 상태로 두고, 재발급은 타이머·첫 요청에서 한다.
    const isExpired = session !== null && session.expiresAt <= Date.now() && !session.refreshToken;
    if (!session || isExpired || !isStaffAdmin(session.user)) {
      currentSession = null;
      sessionExpiry.cancel();
      if (session) {
        await clearStoredAdminSession();
      }
      useAdminAuthStore.getState().clear();
      return null;
    }

    currentSession = session;
    useAdminAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
    if (session.user.adminType === undefined) void refreshSessionUser(session);
    return session;
  } catch {
    // 저장소 읽기 실패(예: 기기가 잠겨 Keychain 에 접근할 수 없음)는 일시적일 수 있어 저장값은 남기고 로그아웃 상태로만 둔다.
    // 손상된 저장값은 readStoredAdminSession 이 지우고 null 을 돌려준다.
    currentSession = null;
    sessionExpiry.cancel();
    useAdminAuthStore.getState().clear();
    return null;
  }
}

export interface AdminLoginOptions {
  /** 처음 등록할 때 쓰는 초대 코드. 정규화해 보내고, 비어 있으면 코드 없이 로그인한다. */
  inviteCode?: string;
}

export async function loginAdmin(
  provider: OAuthProvider,
  options: AdminLoginOptions = {},
): Promise<boolean> {
  const inviteCode = normalizeInviteCode(options.inviteCode ?? '');
  const { status, user } = useAdminAuthStore.getState();
  useAdminAuthStore.getState().setStatus('loading');
  useAdminAuthStore.getState().setError(null);

  try {
    const code = await requestOAuthCode(provider, inviteCode ? { inviteCode } : {});

    if (code === null) {
      useAdminAuthStore.setState({ status, user });
      return false;
    }

    const session = await createSession(code);
    useAdminAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
    return true;
  } catch (error) {
    useAdminAuthStore.setState({ status, user, error: getErrorMessage(error) });
    throw error;
  }
}

/**
 * 이메일 로그인·가입 공통 흐름. 성공하면 스토어에 사용자를 넣어 가드가 홈으로 보내게 한다.
 * 실패 문구는 화면이 직접 보여 준다 — 소셜 로그인 화면 문구(store.error)와 섞이지 않게 store.error 는 건드리지 않는다.
 */
async function startEmailSession(
  action: AdminEmailAuthAction,
  requestToken: (baseUrl: string) => Promise<AuthTokens>,
): Promise<void> {
  const { status, user } = useAdminAuthStore.getState();
  useAdminAuthStore.getState().setStatus('loading');

  try {
    const baseUrl = getApiBaseUrl();
    const session = await createSessionFromToken(baseUrl, await requestToken(baseUrl));
    useAdminAuthStore.getState().setUser(session.user);
    scheduleSessionExpiry(session);
  } catch (error) {
    useAdminAuthStore.setState({ status, user });
    throw new AuthError(
      toAdminEmailAuthErrorMessage(error, action),
      error instanceof AuthError ? error.status : undefined,
      error instanceof AuthError ? error.serverMessage : undefined,
    );
  }
}

/** 이메일 관리자 로그인(이미 관리자인 이메일 계정만). 실패하면 사용자용 문구를 담은 `AuthError` 를 던진다. */
export async function loginAdminWithEmail(values: EmailLoginRequest): Promise<void> {
  const request = { email: values.email.trim(), password: values.password };
  await startEmailSession('login', (baseUrl) => loginWithEmail(baseUrl, request, 'admin'));
}

/**
 * 이메일 관리자 가입. 새 계정·일반 계정은 초대 코드가 있어야 하고, 이미 관리자인 계정은 비밀번호만 맞으면 로그인된다.
 * 초대 코드는 정규화해 보내고, 비어 있으면 보내지 않는다. 실패하면 사용자용 문구를 담은 `AuthError` 를 던진다.
 */
export async function signUpAdminWithEmail(values: AdminEmailSignUpRequest): Promise<void> {
  const inviteCode = normalizeInviteCode(values.inviteCode ?? '');
  const request: AdminEmailSignUpRequest = {
    email: values.email.trim(),
    password: values.password,
    name: values.name.trim(),
    ...(inviteCode ? { inviteCode } : {}),
  };
  await startEmailSession('signUp', (baseUrl) => requestAdminEmailSignUp(baseUrl, request));
}

export async function initializeAdminAuthSession(): Promise<void> {
  useAdminAuthStore.getState().setStatus('initializing');
  await restoreSession();
}

/** 재발급 진행 중인 요청. 동시에 여러 번 불려도 서버에는 하나만 보낸다(폐기된 토큰 재사용은 탈취로 처리된다). */
let refreshInFlight: Promise<string | null> | null = null;

/**
 * refresh token 으로 액세스 토큰을 재발급하고 세션(액세스·만료·refresh)을 교체 저장한다. 새 액세스 토큰을 돌려준다.
 * - 진행 중이면 같은 결과를 기다린다(single-flight).
 * - 다시 로그인해야 하면(refresh token 없음·서버 401) 로그아웃하고 null.
 * - 네트워크 실패 등 결과를 모르면 세션을 그대로 두고 에러를 던진다 — 오프라인에서 로그아웃되지 않게.
 */
export function refreshAdminAccessToken(): Promise<string | null> {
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
    if (currentSession === session) await logoutAdmin().catch(() => {});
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
    await storeAdminSession(next);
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

/**
 * API 요청에 붙일 토큰. 메모리 세션만 읽어 요청마다 저장소를 열지 않는다.
 * 만료됐으면 refresh token 으로 재발급한 토큰을 쓴다. 재발급할 수 없으면 요청을 보내기 전에 막도록 세션 만료 에러를 던진다
 * (`configureApi` 가 로그아웃시킨다). 재발급 결과를 모르면(네트워크) 그 에러를 던진다.
 */
export async function readAdminAccessToken(): Promise<string | null> {
  if (currentSession === null) return null;
  if (currentSession.expiresAt > Date.now()) return currentSession.accessToken;
  if (!currentSession.refreshToken) throw createSessionExpiredError();
  const token = await refreshAdminAccessToken();
  if (token === null) throw createSessionExpiredError();
  return token;
}

export async function logoutAdmin(): Promise<void> {
  const session = currentSession;
  currentSession = null;
  sessionExpiry.cancel();

  try {
    await clearStoredAdminSession();
  } catch (error) {
    // 저장값을 못 지웠으면 세션을 되돌려, 다시 시도할 때까지 앱이 그대로 동작하게 한다.
    // 이미 만료된 세션은 되돌리면 로그아웃이 되풀이되고 다음 실행 때 어차피 버려지므로 그대로 로그아웃시킨다.
    if (session && session.expiresAt > Date.now()) {
      currentSession = session;
      scheduleSessionExpiry(session);
      useAdminAuthStore.getState().setError(LOGOUT_ERROR_MESSAGE);
      throw error;
    }
  }

  useAdminAuthStore.getState().clear();
  startRefreshTokenRevoke(session?.refreshToken);
}

/**
 * 관리자 회원 탈퇴. 서버에서 계정을 지운 뒤 이 기기의 세션을 정리해 가드가 로그인 화면으로 보내게 한다.
 * 탈퇴할 수 없으면(409: 마지막 관리자, 초대 코드를 발급하는 첫 관리자 등) `ApiError` 를 던지고 세션은 그대로 둔다.
 */
export async function withdrawAdmin(): Promise<void> {
  try {
    await withdrawCurrentUser();
  } catch (error) {
    // 404 는 이미 탈퇴된 계정(탈퇴 요청이 겹쳐 늦게 처리된 쪽)이다 — 성공과 같이 세션을 정리한다.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }

  currentSession = null;
  sessionExpiry.cancel();
  try {
    await clearStoredAdminSession();
  } catch {
    // 계정은 이미 지워졌으니 저장값을 못 지워도 로그아웃 상태로 보낸다.
    // 남은 저장값은 다음 실행 때 복원되더라도 첫 요청이 401 이 나 로그아웃된다.
  }
  useAdminAuthStore.getState().clear();
}
