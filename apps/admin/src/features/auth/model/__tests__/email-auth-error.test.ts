import { AuthError } from '@taekbae/api';

import {
  DEFAULT_ADMIN_EMAIL_AUTH_ERROR_MESSAGE,
  toAdminEmailAuthErrorMessage,
} from '../email-auth-error';

describe('toAdminEmailAuthErrorMessage', () => {
  it.each([
    [
      'login',
      401,
      '이메일 또는 비밀번호가 맞지 않아요. Google·DataGSM·Apple로 가입한 계정이면 그 방법으로 로그인해 주세요.',
    ],
    ['login', 403, '관리자 계정이 아니에요. 초대 코드로 먼저 가입해 주세요.'],
    ['signUp', 400, '입력한 정보를 확인해 주세요.'],
    ['signUp', 401, '이미 가입된 이메일이에요. 기존 비밀번호를 입력해 주세요.'],
    ['signUp', 403, '초대 코드를 입력해 주세요.'],
    ['signUp', 409, 'Google·DataGSM·Apple로 가입한 이메일이에요. 그 방법으로 로그인해 주세요.'],
  ] as const)('%s %d → app message', (action, status, expected) => {
    expect(toAdminEmailAuthErrorMessage(new AuthError('HTTP', status), action)).toBe(expected);
  });

  it('shows the invite code reason of a sign-up 400', () => {
    const error = new AuthError(
      '초대 코드 형식이 올바르지 않습니다.',
      400,
      '초대 코드 형식이 올바르지 않습니다.',
    );
    expect(toAdminEmailAuthErrorMessage(error, 'signUp')).toBe(
      '초대 코드 형식이 올바르지 않습니다.',
    );
  });

  it('falls back to the AuthError message, then to the default', () => {
    expect(
      toAdminEmailAuthErrorMessage(new AuthError('네트워크 오류가 발생했습니다.'), 'login'),
    ).toBe('네트워크 오류가 발생했습니다.');
    expect(toAdminEmailAuthErrorMessage(new Error('boom'), 'login')).toBe(
      DEFAULT_ADMIN_EMAIL_AUTH_ERROR_MESSAGE,
    );
  });
});
