import { AuthError } from '@taekbae/api';

import { DEFAULT_EMAIL_AUTH_ERROR_MESSAGE, toEmailAuthErrorMessage } from '../email-auth-error';

describe('toEmailAuthErrorMessage', () => {
  it.each([
    ['login', 400, '이메일 형식을 확인해 주세요.'],
    [
      'login',
      401,
      '이메일 또는 비밀번호가 맞지 않아요. DataGSM으로 가입했다면 DataGSM으로 로그인해 주세요.',
    ],
    ['sendCode', 409, '이미 가입된 이메일이에요. 로그인해 주세요.'],
    ['sendCode', 429, '인증번호는 1분에 한 번만 받을 수 있어요.'],
    ['sendCode', 503, '인증 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'],
    ['confirmCode', 400, '인증번호가 맞지 않거나 만료됐어요.'],
    ['confirmCode', 429, '인증번호를 5번 틀렸어요. 인증번호를 다시 받아 주세요.'],
    ['signUp', 400, '입력한 정보를 확인해 주세요.'],
    ['signUp', 409, '이미 가입된 이메일이에요.'],
  ] as const)('%s %d → app message', (action, status, expected) => {
    expect(toEmailAuthErrorMessage(new AuthError('HTTP', status), action)).toBe(expected);
  });

  it.each(['sendCode', 'confirmCode'] as const)('%s prefers the server message', (action) => {
    const error = new AuthError('서버 문구', 429, '서버 문구');
    expect(toEmailAuthErrorMessage(error, action)).toBe('서버 문구');
  });

  it('shows the server reason of a sign-up 400 only', () => {
    expect(
      toEmailAuthErrorMessage(
        new AuthError('인증 후 30분이 지났습니다.', 400, '인증 후 30분이 지났습니다.'),
        'signUp',
      ),
    ).toBe('인증 후 30분이 지났습니다.');
    expect(toEmailAuthErrorMessage(new AuthError('x', 409, 'x'), 'signUp')).toBe(
      '이미 가입된 이메일이에요.',
    );
  });

  it('ignores the server message for login', () => {
    expect(
      toEmailAuthErrorMessage(new AuthError('Unauthorized', 401, 'Unauthorized'), 'login'),
    ).toContain('이메일 또는 비밀번호가 맞지 않아요');
  });

  it('falls back to the AuthError message, then to the default', () => {
    expect(toEmailAuthErrorMessage(new AuthError('네트워크 오류가 발생했습니다.'), 'login')).toBe(
      '네트워크 오류가 발생했습니다.',
    );
    expect(toEmailAuthErrorMessage(new Error('boom'), 'signUp')).toBe(
      DEFAULT_EMAIL_AUTH_ERROR_MESSAGE,
    );
  });
});
