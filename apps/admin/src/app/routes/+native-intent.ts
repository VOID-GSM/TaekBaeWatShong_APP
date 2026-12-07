import { OAUTH_REDIRECT_PATH } from '@/features/auth';

/**
 * OAuth 콜백 딥링크는 인증 브라우저 세션이 처리한다. 라우터가 화면으로 열지 않게 한다.
 * - 앱이 떠 있을 때(Android Custom Tab 은 콜백을 앱 딥링크로도 넘긴다): null 을 돌려 이동하지 않는다.
 *   '/' 로 보내면 미인증 가드가 /login 으로 돌려, 초대 코드 화면이 스택에서 빠지며 입력값·실패 문구가 사라진다.
 * - 콜백으로 앱이 새로 열렸을 때: 열 화면이 필요하므로 홈으로 보낸다(미인증이면 가드가 /login 으로 보낸다).
 */
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}): string | null {
  if (!path.includes(OAUTH_REDIRECT_PATH)) return path;
  return initial ? '/' : null;
}
