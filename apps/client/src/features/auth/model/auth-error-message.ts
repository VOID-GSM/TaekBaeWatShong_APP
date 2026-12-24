import { AuthError } from '@taekbae/api';

const DEFAULT_MESSAGE = '문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 이메일 로그인·가입 화면에 보여 줄 문구. `AuthError` 만 그대로 쓰고, 그 밖의 예외 내용은 노출하지 않는다. */
export function toAuthErrorMessage(error: unknown): string {
  return error instanceof AuthError ? error.message : DEFAULT_MESSAGE;
}
