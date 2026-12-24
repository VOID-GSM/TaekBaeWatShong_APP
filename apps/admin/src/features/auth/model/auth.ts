import {
  ApiError,
  AuthError,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCode,
  fetchCurrentUser,
  type OAuthProvider,
  readTokenExpiresAt,
  resolveApiBaseUrl,
  withdrawCurrentUser,
} from '@taekbae/api';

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

// 관리자 앱은 아직 refresh token 재발급을 쓰지 않아, 만료 시각에 로그아웃해 가드가 로그인 화면으로 보내게 한다.
// 저장소를 다시 읽지 않고 메모리의 만료 시각만 보므로 로그아웃과 경합하지 않는다.
const sessionExpiry = createExpiryTimer(() => void logoutAdmin().catch(() => {}));

async function createSession(code: string): Promise<AdminSession> {
  const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
  const accessToken = await exchangeAuthCode(baseUrl, code);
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

  const session: AdminSession = { accessToken, expiresAt, user: user.data };
  await storeAdminSession(session);
  currentSession = session;
  return session;
}

/**
 * 관리자 유형(`adminType`)이 생기기 전에 저장된 세션은 사용자 정보를 다시 받아 채운다. 그 전까지는 유형을 모르는
 * 관리자(학생생활안전부 화면)로 보이고, 실패하면 그대로 둔다 — 다음 앱 실행 때 다시 받는다.
 */
async function refreshSessionUser(session: AdminSession): Promise<void> {
  try {
    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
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
    if (!session || session.expiresAt <= Date.now() || !isStaffAdmin(session.user)) {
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
    sessionExpiry.schedule(session.expiresAt);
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
    sessionExpiry.schedule(session.expiresAt);
    return true;
  } catch (error) {
    useAdminAuthStore.setState({ status, user, error: getErrorMessage(error) });
    throw error;
  }
}

export async function initializeAdminAuthSession(): Promise<void> {
  useAdminAuthStore.getState().setStatus('initializing');
  await restoreSession();
}

/**
 * API 요청에 붙일 토큰. 메모리 세션만 읽어 요청마다 저장소를 열지 않는다.
 * 만료됐으면 요청을 보내기 전에 막도록 세션 만료 에러를 던진다(`configureApi` 가 로그아웃시킨다).
 */
export async function readAdminAccessToken(): Promise<string | null> {
  if (currentSession === null) return null;
  if (currentSession.expiresAt <= Date.now()) throw createSessionExpiredError();
  return currentSession.accessToken;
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
      sessionExpiry.schedule(session.expiresAt);
      useAdminAuthStore.getState().setError(LOGOUT_ERROR_MESSAGE);
      throw error;
    }
  }

  useAdminAuthStore.getState().clear();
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
