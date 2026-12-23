import { AuthError } from '@taekbae/api';

/** 이메일 로그인·가입에서 실패할 수 있는 단계 */
export type EmailAuthAction = 'login' | 'sendCode' | 'confirmCode' | 'signUp';

export const DEFAULT_EMAIL_AUTH_ERROR_MESSAGE =
  '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';

const ALREADY_SIGNED_UP_MESSAGE = '이미 가입된 이메일이에요.';

/**
 * 단계별 상태 코드 → 앱 문구. 서버 검증 오류(400 등)는 사유 문구가 없어 상태 코드로 고른다.
 * 서버가 사용자용 `message` 를 주는 경우는 `shouldUseServerMessage` 가 그 문구를 먼저 고른다.
 */
const STATUS_MESSAGES: Record<EmailAuthAction, Partial<Record<number, string>>> = {
  login: {
    400: '이메일 형식을 확인해 주세요.',
    401: '이메일 또는 비밀번호가 맞지 않아요. DataGSM으로 가입했다면 DataGSM으로 로그인해 주세요.',
  },
  sendCode: {
    409: `${ALREADY_SIGNED_UP_MESSAGE} 로그인해 주세요.`,
    429: '인증번호는 1분에 한 번만 받을 수 있어요.',
    503: '인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
  },
  confirmCode: {
    400: '인증번호가 맞지 않거나 만료됐어요.',
    429: '인증번호를 5번 틀렸어요. 인증번호를 다시 받아 주세요.',
  },
  signUp: {
    400: '입력한 정보를 확인해 주세요.',
    409: ALREADY_SIGNED_UP_MESSAGE,
  },
};

/** 서버 `message` 를 먼저 보여 줄 단계. 가입은 400(미인증·인증 30분 경과)에서만 서버 문구가 온다. */
function shouldUseServerMessage(action: EmailAuthAction, status: number | undefined): boolean {
  if (action === 'sendCode' || action === 'confirmCode') return true;
  return action === 'signUp' && status === 400;
}

/** 이메일 로그인·인증·가입 실패 → 화면에 보여 줄 문구. */
export function toEmailAuthErrorMessage(error: unknown, action: EmailAuthAction): string {
  if (!(error instanceof AuthError)) return DEFAULT_EMAIL_AUTH_ERROR_MESSAGE;

  if (error.serverMessage && shouldUseServerMessage(action, error.status)) {
    return error.serverMessage;
  }

  const known = error.status === undefined ? undefined : STATUS_MESSAGES[action][error.status];
  return known ?? error.message;
}
