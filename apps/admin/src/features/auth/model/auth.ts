import {
  AuthError,
  createExpiryTimer,
  createSessionExpiredError,
  exchangeAuthCode,
  fetchCurrentUser,
  type OAuthProvider,
  readTokenExpiresAt,
  resolveApiBaseUrl,
} from '@taekbae/api';

import { adminUserSchema } from '@/entities/user';

import { requestOAuthCode } from '../api/oauth-login';
import {
  type AdminSession,
  clearStoredAdminSession,
  readStoredAdminSession,
  storeAdminSession,
} from '../api/session-storage';
import { useAdminAuthStore } from './auth-store';

/** API 요청마다 SecureStore 를 읽지 않도록 로그인·복원한 세션을 메모리에 둔다. */
let currentSession: AdminSession | null = null;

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
function startLogoutCleanup(session: AdminSession | null): void {
  if (!session || !logoutCleanup) return;
  logoutCleanup(session.accessToken).catch(() => {
    // 실패해도 로그아웃은 이미 끝났다.
  });
}

function getErrorMessage(error: unknown): string {
  return error instanceof AuthError
    ? error.message
    : '로그인 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

const LOGOUT_ERROR_MESSAGE = '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';

// 백엔드에 토큰 갱신 API 가 없어, 만료 시각에 로그아웃해 가드가 로그인 화면으로 보내게 한다.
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

  const session: AdminSession = { accessToken, expiresAt, user: user.data };
  await storeAdminSession(session);
  currentSession = session;
  return session;
}

async function restoreSession(): Promise<AdminSession | null> {
  try {
    const session = await readStoredAdminSession();

    if (!session || session.expiresAt <= Date.now()) {
      currentSession = null;
      sessionExpiry.cancel();
      if (session) {
        await clearStoredAdminSession();
        // 앱을 꺼 둔 사이 만료된 세션도 로그아웃과 같다. 스플래시를 늦추지 않게 기다리지 않는다.
        startLogoutCleanup(session);
      }
      useAdminAuthStore.getState().clear();
      return null;
    }

    currentSession = session;
    useAdminAuthStore.getState().setUser(session.user);
    sessionExpiry.schedule(session.expiresAt);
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

export async function loginAdmin(provider: OAuthProvider): Promise<boolean> {
  const { status, user } = useAdminAuthStore.getState();
  useAdminAuthStore.getState().setStatus('loading');
  useAdminAuthStore.getState().setError(null);

  try {
    const code = await requestOAuthCode(provider);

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
  // 토큰은 위에서 잡아 뒀으니 세션을 지운 뒤에 시작해도 된다.
  startLogoutCleanup(session);
}
