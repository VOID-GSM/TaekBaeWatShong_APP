import { DEFAULT_LOGIN_ERROR_MESSAGE, toLoginErrorMessage } from '../login-error';

describe('toLoginErrorMessage', () => {
  it.each([
    ['local_account', '이메일로 가입한 계정은 DataGSM 로그인과 연결할 수 없어요'],
    ['inactive_account', '로그인할 수 없는 상태의 DataGSM 계정이에요'],
    ['unsupported_object_type', '학생·선생님 DataGSM 계정으로만'],
    [' INACTIVE_ACCOUNT ', '로그인할 수 없는 상태의 DataGSM 계정이에요'],
  ])('errorCode %j 를 앱 문구로 바꾼다', (errorCode, expected) => {
    expect(toLoginErrorMessage({ error: '서버 문구', errorCode })).toContain(expected);
  });

  it.each([
    ['이메일로 가입한 계정입니다. 이메일 로그인으로 로그인해주세요', '다른 계정으로 시도해 주세요'],
    [
      '이메일로 가입한 계정입니다. 이메일 로그인으로 로그인해주세요.',
      '다른 계정으로 시도해 주세요',
    ],
    [
      'DataGSM 계정 상태(INACTIVE)로는 로그인할 수 없습니다',
      'DataGSM에서 계정 상태를 확인해 주세요',
    ],
  ])('errorCode 가 없는 예전 서버 문구 %j 도 앱 문구로 바꾼다', (error, expected) => {
    expect(toLoginErrorMessage({ error })).toContain(expected);
  });

  it.each([
    ['로그인에 실패했습니다. 잠시 후 다시 시도해주세요', 'oauth_failed'],
    ['Apple 계정 이메일이 인증되지 않았습니다', 'unverified_email'],
    ['서버가 나중에 추가한 안내', 'new_future_code'],
  ])('앱 문구가 없는 errorCode 는 서버 error 문구 %j 를 그대로 보여 준다', (error, errorCode) => {
    expect(toLoginErrorMessage({ error, errorCode })).toBe(error);
  });

  it.each([
    [
      {
        error:
          '회원가입을 위해 /auth/login?role=STUDENT 또는 /auth/login?role=TEACHER 로 로그인해주세요',
        errorCode: 'role_required',
      },
    ],
    [{ error: '/auth/login 으로 로그인해주세요', errorCode: 'LOGIN_TYPE_REQUIRED' }],
    [{ error: '[invalid_token_response] I/O error on POST request for "https://internal"' }],
    [{ errorCode: 'oauth_failed' }],
    [{ error: '   ', errorCode: 'oauth_failed' }],
    [{}],
  ])('개발용 안내·errorCode 없는 원문·빈 문구 %j 는 기본 문구로 보여 준다', (params) => {
    expect(toLoginErrorMessage(params)).toBe(DEFAULT_LOGIN_ERROR_MESSAGE);
  });
});
