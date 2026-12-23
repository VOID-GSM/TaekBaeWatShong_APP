import { AuthError } from '@taekbae/api';

/** 관리자 이메일 로그인·가입에서 실패할 수 있는 단계 */
export type AdminEmailAuthAction = 'login' | 'signUp';

export const DEFAULT_ADMIN_EMAIL_AUTH_ERROR_MESSAGE =
  '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 단계별 상태 코드 → 앱 문구. 서버 검증·인증 오류는 사유 문구가 없어 상태 코드로 고른다. */
const STATUS_MESSAGES: Record<AdminEmailAuthAction, Partial<Record<number, string>>> = {
  login: {
    400: '이메일 형식을 확인해 주세요.',
    401: '이메일 또는 비밀번호가 맞지 않아요. Google·DataGSM·Apple로 가입한 계정이면 그 방법으로 로그인해 주세요.',
    403: '관리자 계정이 아니에요. 초대 코드로 먼저 가입해 주세요.',
  },
  signUp: {
    400: '입력한 정보를 확인해 주세요.',
    401: '이미 가입된 이메일이에요. 기존 비밀번호를 입력해 주세요.',
    403: '초대 코드를 입력해 주세요.',
    409: 'Google·DataGSM·Apple로 가입한 이메일이에요. 그 방법으로 로그인해 주세요.',
  },
};

/** 관리자 이메일 로그인·가입 실패 → 화면에 보여 줄 문구. 가입 400 의 초대 코드 오류만 서버 문구를 그대로 쓴다. */
export function toAdminEmailAuthErrorMessage(error: unknown, action: AdminEmailAuthAction): string {
  if (!(error instanceof AuthError)) return DEFAULT_ADMIN_EMAIL_AUTH_ERROR_MESSAGE;

  if (action === 'signUp' && error.status === 400 && error.serverMessage) {
    return error.serverMessage;
  }

  const known = error.status === undefined ? undefined : STATUS_MESSAGES[action][error.status];
  return known ?? error.message;
}
