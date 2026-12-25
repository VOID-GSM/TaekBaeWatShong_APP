import {
  ApiError,
  AuthError,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCodeForTokens,
  fetchCurrentUser,
  loginAdminWithEmailPassword,
  type OAuthProvider,
  readTokenLocalExpiresAt,
  refreshAuthTokens,
  resolveApiBaseUrl,
  revokeRefreshToken,
  signUpAdminWithEmail,
  withdrawCurrentUser,
} from '@taekbae/api';
import type { TokenResponse } from '@taekbae/types';

import { adminUserSchema, isStaffAdmin } from '@/entities/user';

import { requestOAuthCode } from '../api/oauth-login';
import {
  type AdminSession,
  clearStoredAdminSession,
  readStoredAdminSession,
  storeAdminSession,
} from '../api/session-storage';
import { useAdminAuthStore } from './auth-store';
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

function scheduleExpiry(session: AdminSession): void {
  if (!session.refreshToken) {
    sessionExpiry.schedule(session.expiresAt);
    return;
  }
  sessionExpiry.schedule(
    Math.max(session.expiresAt - REFRESH_MARGIN_MS, Date.now() + MIN_REFRESH_DELAY_MS),
  );
}

function needsRefresh(session: AdminSession): boolean {
  return session.expiresAt - REFRESH_MARGIN_MS <= Date.now();
}

/** 서버가 refresh token 을 거절했다(만료·폐기·재사용 감지) — 다시 로그인해야 한다. 네트워크 오류와 구분한다. */
function isRefreshRejected(error: unknown): boolean {
  return (
    (error instanceof AuthError || error instanceof ApiError) &&
    (error.status === 400 || error.status === 401)
  );
}

/** 토큰 응답을 이 기기 시계 기준의 만료 시각과 함께 읽는다. 기기 시계가 서버와 달라도 재발급이 반복되지 않게. */
function readExpiresAt(accessToken: string): number {
  const expiresAt = readTokenLocalExpiresAt(accessToken);
  if (expiresAt === null) {
    throw new AuthError('인증 서버가 올바르지 않은 토큰을 반환했습니다.');
  }
  return expiresAt;
}

/** 진행 중인 재발급. 동시에 여러 요청이 만료를 만나도 한 번만 보낸다 — refresh token 은 한 번 쓰면 폐기된다. */
let pendingRefresh: Promise<AdminSession> | null = null;

function refreshSession(session: AdminSession): Promise<AdminSession> {
  pendingRefresh ??= (async () => {
    const refreshToken = session.refreshToken;
    if (!refreshToken) throw createSessionExpiredError();

    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
    const tokens = await refreshAuthTokens(baseUrl, refreshToken);
    const expiresAt = readTokenLocalExpiresAt(tokens.token);
    if (expiresAt === null) throw createSessionExpiredError();
    // 기다리는 사이 로그아웃했으면 세션을 되살리지 않는다.
    if (currentSession !== session) throw createSessionExpiredError();

    const next: AdminSession = {
      accessToken: tokens.token,
      expiresAt,
      user: session.user,
      refreshToken: tokens.refreshToken ?? refreshToken,
    };
    currentSession = next;
    refreshFailures = 0;
    scheduleExpiry(next);
    try {
      await storeAdminSession(next);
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
    await logoutAdmin().catch(() => {});
    return;
  }

  try {
    await refreshSession(session);
  } catch (error) {
    if (isRefreshRejected(error)) {
      await logoutAdmin().catch(() => {});
    } else if (currentSession === session) {
      // 오프라인 등 일시적인 실패. 세션은 두고 잠시 뒤 다시 시도한다. 그사이 요청은 readAdminAccessToken 이 재발급을 시도한다.
      sessionExpiry.schedule(Date.now() + nextRefreshRetryDelay());
    }
  }
}

/** 서버의 refresh token 을 폐기한다. 기다리지 않고 시작만 한다 — 실패해도 30일 뒤 서버에서 만료된다. */
function startRevokeRefreshToken(refreshToken: string | undefined): void {
  if (!refreshToken) return;
  try {
    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
    revokeRefreshToken(baseUrl, refreshToken).catch(() => {});
  } catch {
    // API 주소가 없으면 폐기할 수 없다.
  }
}

/** 로그인 응답(토큰)으로 세션을 만든다. 소셜·이메일 로그인이 같이 쓴다. 학생생활안전부 관리자만 받는다. */
async function createSessionFromTokens(
  baseUrl: string,
  tokens: TokenResponse,
): Promise<AdminSession> {
  const accessToken = tokens.token;
  const expiresAt = readExpiresAt(accessToken);
  // 로그인하지 못하고 끝나면 받은 refresh token 을 서버에서 폐기한다 — 30일 동안 쓰이지 않은 채 살아 있지 않게.
  const discard = () => startRevokeRefreshToken(tokens.refreshToken);

  const user = adminUserSchema.safeParse(
    await fetchCurrentUser(baseUrl, accessToken).catch((error: unknown) => {
      discard();
      throw error;
    }),
  );

  if (!user.success) {
    discard();
    throw new AuthError('관리자 계정으로만 로그인할 수 있습니다.');
  }

  if (!isStaffAdmin(user.data)) {
    discard();
    throw new AuthError(STAFF_ONLY_LOGIN_MESSAGE);
  }

  const session: AdminSession = {
    accessToken,
    expiresAt,
    user: user.data,
    refreshToken: tokens.refreshToken,
  };
  try {
    await storeAdminSession(session);
  } catch (error) {
    discard();
    throw error;
  }
  currentSession = session;
  return session;
}

async function createSession(code: string): Promise<AdminSession> {
  const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  return createSessionFromTokens(baseUrl, await exchangeAuthCodeForTokens(baseUrl, code));
}

/** 새로 로그인한 세션으로 앱을 연다. 스토어에 사용자가 들어가면 라우트 가드가 홈으로 보낸다. */
function startSession(session: AdminSession): void {
  useAdminAuthStore.getState().setUser(session.user);
  refreshFailures = 0;
  scheduleExpiry(session);
}

/**
 * 관리자 유형(`adminType`)이 생기기 전에 저장된 세션은 사용자 정보를 다시 받아 채운다. 그 전까지는 유형을 모르는
 * 관리자(학생생활안전부 화면)로 보이고, 실패하면 그대로 둔다 — 다음 앱 실행 때 다시 받는다.
 */
async function refreshSessionUser(session: AdminSession): Promise<void> {
  try {
    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
    const user = adminUserSchema.safeParse(await fetchCurrentUser(baseUrl, session.accessToken));
    // 그 사이 로그아웃·재로그인·토큰 재발급을 했으면 지금 세션을 덮어쓰지 않는다.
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

/** 복원하지 않는 세션을 지우고 로그아웃 상태로 둔다. */
async function discardRestoredSession(session: AdminSession | null): Promise<null> {
  currentSession = null;
  sessionExpiry.cancel();
  if (session) {
    await clearStoredAdminSession();
  }
  useAdminAuthStore.getState().clear();
  return null;
}

function startRestoredSession(session: AdminSession): AdminSession {
  useAdminAuthStore.getState().setUser(session.user);
  if (session.user.adminType === undefined) void refreshSessionUser(session);
  return session;
}

async function restoreSession(): Promise<AdminSession | null> {
  try {
    const session = await readStoredAdminSession();

    // 학생생활안전부가 아닌 관리자(택배기사 등)의 예전 세션도 버린다 — 이제 이 앱을 쓸 수 없다.
    if (!session || !isStaffAdmin(session.user)) {
      startRevokeRefreshToken(session?.refreshToken);
      return await discardRestoredSession(session);
    }

    if (session.expiresAt <= Date.now()) {
      if (!session.refreshToken) return await discardRestoredSession(session);
      return await restoreExpiredSession(session);
    }

    currentSession = session;
    refreshFailures = 0;
    scheduleExpiry(session);
    return startRestoredSession(session);
  } catch {
    // 저장소 읽기 실패(예: 기기가 잠겨 Keychain 에 접근할 수 없음)는 일시적일 수 있어 저장값은 남기고 로그아웃 상태로만 둔다.
    // 손상된 저장값은 readStoredAdminSession 이 지우고 null 을 돌려준다.
    currentSession = null;
    sessionExpiry.cancel();
    useAdminAuthStore.getState().clear();
    return null;
  }
}

/**
 * 앱을 꺼 둔 사이 액세스 토큰이 만료된 세션. refresh token 으로 재발급해 로그인을 이어 간다.
 * 서버가 거절하면 로그아웃하고, 오프라인이면 저장된 사용자로 일단 들어가 요청 때 다시 재발급한다.
 */
async function restoreExpiredSession(session: AdminSession): Promise<AdminSession | null> {
  currentSession = session;
  try {
    return startRestoredSession(await refreshSession(session));
  } catch (error) {
    if (!isRefreshRejected(error)) {
      sessionExpiry.schedule(Date.now() + nextRefreshRetryDelay());
      return startRestoredSession(session);
    }
    try {
      return await discardRestoredSession(session);
    } catch {
      // 저장값을 못 지워도 다음 실행 때 다시 거절되어 지워진다.
      return null;
    }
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
  // 다른 로그인(이메일 포함)이 진행 중이면 시작하지 않는다 — 끝나는 순서에 따라 서로의 세션을 덮어쓴다.
  if (status === 'loading') return false;
  useAdminAuthStore.getState().setStatus('loading');
  useAdminAuthStore.getState().setError(null);

  try {
    const code = await requestOAuthCode(provider, inviteCode ? { inviteCode } : {});

    if (code === null) {
      useAdminAuthStore.setState({ status, user });
      return false;
    }

    startSession(await createSession(code));
    return true;
  } catch (error) {
    useAdminAuthStore.setState({ status, user, error: getErrorMessage(error) });
    throw error;
  }
}

const LOGIN_IN_PROGRESS_MESSAGE = '다른 로그인이 진행 중이에요. 잠시 후 다시 시도해 주세요.';

/**
 * 이메일로 받은 토큰으로 세션을 연다. 소셜 로그인과 같이 그동안 스토어를 'loading' 으로 두어
 * 다른 로그인 버튼을 막고, 이미 로그인이 진행 중이면 시작하지 않는다.
 * 실패하면 상태만 되돌리고 오류를 던진다 — 문구는 입력값을 가진 폼이 보여 준다(스토어 error 에 넣지 않는다).
 */
async function loginWithEmailTokens(
  requestTokens: (baseUrl: string) => Promise<TokenResponse>,
): Promise<void> {
  const { status, user } = useAdminAuthStore.getState();
  if (status === 'loading') {
    throw new AuthError(LOGIN_IN_PROGRESS_MESSAGE);
  }
  useAdminAuthStore.getState().setStatus('loading');
  useAdminAuthStore.getState().setError(null);

  try {
    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
    startSession(await createSessionFromTokens(baseUrl, await requestTokens(baseUrl)));
  } catch (error) {
    useAdminAuthStore.setState({ status, user });
    throw error;
  }
}

/**
 * 이메일·비밀번호로 로그인한다. 이미 관리자로 등록된 이메일 가입 계정만 된다.
 * 실패하면 `AuthError` 를 던진다 — 화면이 입력값을 두고 문구를 보여 준다.
 */
export async function loginAdminWithEmail(email: string, password: string): Promise<void> {
  await loginWithEmailTokens((baseUrl) =>
    loginAdminWithEmailPassword(baseUrl, { email, password }),
  );
}

export interface AdminEmailRegistration {
  inviteCode: string;
  name: string;
  email: string;
  password: string;
}

/**
 * 초대 코드로 이메일 관리자 계정을 만들거나, 이미 이메일로 가입한 계정을 관리자로 올리고 바로 로그인한다.
 * 등록은 됐는데 로그인 상태를 만들지 못했어도 같은 입력으로 다시 시도하면 된다 — 이미 관리자인 계정은 비밀번호만 맞으면
 * 서버가 초대 코드를 쓰지 않고 토큰을 준다.
 */
export async function registerAdminWithEmail({
  inviteCode,
  name,
  email,
  password,
}: AdminEmailRegistration): Promise<void> {
  await loginWithEmailTokens((baseUrl) =>
    signUpAdminWithEmail(baseUrl, {
      email,
      password,
      name,
      inviteCode: normalizeInviteCode(inviteCode),
    }),
  );
}

export async function initializeAdminAuthSession(): Promise<void> {
  useAdminAuthStore.getState().setStatus('initializing');
  await restoreSession();
}

/**
 * API 요청마다 불린다 — 메모리의 세션만 읽어 요청마다 저장소를 열지 않는다.
 * 만료가 가까우면 refresh token 으로 재발급한 토큰을 준다.
 * 재발급을 서버가 거절했거나 refresh token 이 없는 세션이 만료됐으면 세션 만료 에러를 던진다(`configureApi` 가 로그아웃시킨다).
 * 네트워크 오류로 재발급하지 못하면 로그아웃시키지 않고 그 요청만 실패시킨다.
 */
export async function readAdminAccessToken(): Promise<string | null> {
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
export async function refreshAdminAccessToken(failedToken: string | null): Promise<boolean> {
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
      scheduleExpiry(session);
      useAdminAuthStore.getState().setError(LOGOUT_ERROR_MESSAGE);
      throw error;
    }
  }

  useAdminAuthStore.getState().clear();
  // 기기에서 지운 refresh token 이 서버에 30일 동안 살아 있지 않게 폐기한다.
  startRevokeRefreshToken(session?.refreshToken);
}

/**
 * 관리자 회원 탈퇴. 서버에서 계정을 지운 뒤 이 기기의 세션을 정리해 가드가 로그인 화면으로 보내게 한다.
 * 탈퇴할 수 없으면(409: 마지막 관리자, 초대 코드를 발급하는 첫 관리자 등) `ApiError` 를 던지고 세션은 그대로 둔다.
 * refresh token 은 서버가 탈퇴하면서 함께 지운다.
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
