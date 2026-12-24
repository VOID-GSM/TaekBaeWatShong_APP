import { AuthError } from '@taekbae/api';

import {
  DEFAULT_ADMIN_LOGIN_ERROR_MESSAGE,
  toAdminEmailAuthErrorMessage,
  toAdminLoginErrorMessage,
} from '../login-error';

describe('toAdminLoginErrorMessage', () => {
  it.each([
    [
      '관리자 계정이 아닙니다',
      "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 처음 등록하기'를 눌러 주세요.",
    ],
    [
      '초대 코드 형식이 올바르지 않습니다.',
      '초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.',
    ],
    [
      '유효하지 않은 초대 코드입니다. 만료되었거나 사용 인원이 다 찬 코드일 수 있습니다.',
      '사용할 수 없는 초대 코드예요. 만료됐거나 인원이 다 찼을 수 있으니 새 코드를 받아 주세요.',
    ],
    [
      '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없습니다. 이메일 관리자 가입에서 초대 코드를 입력해주세요',
      "이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없어요. '이메일로 등록하기'에서 그 계정의 비밀번호로 등록해 주세요.",
    ],
  ])('서버 문구 %j 를 앱 문구로 바꾼다', (error, app) => {
    expect(toAdminLoginErrorMessage({ error })).toBe(app);
  });

  it.each([
    ['관리자 계정이 아닙니다.', '관리자로 등록되지 않은 계정이에요'],
    ['  관리자 계정이 아닙니다  ', '관리자로 등록되지 않은 계정이에요'],
    ['초대 코드 형식이 올바르지 않습니다', '초대 코드 형식이 맞지 않아요'],
    [' 초대 코드 형식이 올바르지 않습니다. ', '초대 코드 형식이 맞지 않아요'],
  ])('끝 마침표·앞뒤 공백이 달라도 %j 를 매핑한다', (error, expected) => {
    expect(toAdminLoginErrorMessage({ error })).toContain(expected);
  });

  it.each([
    ['not_admin', '관리자로 등록되지 않은 계정이에요'],
    ['invalid_invite_code', '사용할 수 없는 초대 코드예요'],
    ['local_account', '이메일로 가입한 계정은 소셜 로그인으로'],
    ['inactive_account', '로그인할 수 없는 상태의 DataGSM 계정이에요'],
    ['unverified_email', 'Apple 계정 이메일이 인증되지 않았어요'],
    [' NOT_ADMIN ', '관리자로 등록되지 않은 계정이에요'],
  ])('모르는 문구라도 errorCode %j 로 앱 문구를 고른다', (errorCode, expected) => {
    expect(toAdminLoginErrorMessage({ error: '바뀐 서버 문구', errorCode })).toContain(expected);
  });

  it('초대 코드 실패는 문구로 형식 오류와 만료를 가린다 — errorCode 보다 문구를 먼저 본다', () => {
    expect(
      toAdminLoginErrorMessage({
        error: '초대 코드 형식이 올바르지 않습니다.',
        errorCode: 'invalid_invite_code',
      }),
    ).toBe('초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.');
  });

  it.each([
    ['로그인에 실패했습니다. 잠시 후 다시 시도해주세요', 'oauth_failed'],
    ['Apple 인증 정보를 확인하지 못했습니다', 'invalid_id_token'],
    ['서버가 나중에 추가한 안내', 'new_future_code'],
  ])('앱 문구가 없는 errorCode 는 서버 error 문구 %j 를 그대로 보여 준다', (error, errorCode) => {
    expect(toAdminLoginErrorMessage({ error, errorCode })).toBe(error);
  });

  it.each([
    [{ error: '/auth/admin/login 으로 로그인해주세요', errorCode: 'login_type_required' }],
    [{ error: '/auth/login?role=STUDENT 로 로그인해주세요', errorCode: 'ROLE_REQUIRED' }],
    [{ error: '[invalid_token_response] An error occurred: {"error":"invalid_client"}' }],
    [{ errorCode: 'oauth_failed' }],
    [{}],
  ])('개발용 안내·errorCode 없는 원문·빈 문구 %j 는 기본 문구로 보여 준다', (params) => {
    expect(toAdminLoginErrorMessage(params)).toBe(DEFAULT_ADMIN_LOGIN_ERROR_MESSAGE);
  });

  it('Apple 로그인이 관리자 계정이 아니라서 실패하면 이메일 가리기 안내를 먼저 보여 준다', () => {
    expect(toAdminLoginErrorMessage({ error: '관리자 계정이 아닙니다' }, 'apple')).toContain(
      "'나의 이메일 가리기'",
    );
    expect(toAdminLoginErrorMessage({ errorCode: 'not_admin' }, 'apple')).toContain(
      "'나의 이메일 가리기'",
    );
  });

  it('Apple 이 아닌 로그인이나 다른 실패에는 기존 문구를 쓴다', () => {
    expect(toAdminLoginErrorMessage({ error: '관리자 계정이 아닙니다' }, 'google')).toBe(
      toAdminLoginErrorMessage({ error: '관리자 계정이 아닙니다' }),
    );
    expect(
      toAdminLoginErrorMessage({ error: '초대 코드 형식이 올바르지 않습니다.' }, 'apple'),
    ).toBe('초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.');
  });
});

describe('toAdminEmailAuthErrorMessage', () => {
  it('관리자가 아니면 이메일 등록 링크를 안내한다', () => {
    expect(toAdminEmailAuthErrorMessage(new AuthError('관리자 계정이 아닙니다.', 403))).toBe(
      "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 이메일 등록하기'를 눌러 주세요.",
    );
  });

  it('초대 코드 오류는 소셜 로그인과 같은 앱 문구로 바꾼다', () => {
    expect(
      toAdminEmailAuthErrorMessage(
        new AuthError(
          '유효하지 않은 초대 코드입니다. 만료되었거나 사용 인원이 다 찬 코드일 수 있습니다.',
          400,
        ),
      ),
    ).toBe(
      '사용할 수 없는 초대 코드예요. 만료됐거나 인원이 다 찼을 수 있으니 새 코드를 받아 주세요.',
    );
  });

  it('그 밖의 AuthError 는 문구를 그대로, 다른 에러는 기본 문구를 쓴다', () => {
    expect(toAdminEmailAuthErrorMessage(new AuthError('비밀번호가 올바르지 않습니다.', 401))).toBe(
      '비밀번호가 올바르지 않습니다.',
    );
    expect(toAdminEmailAuthErrorMessage(new Error('boom'))).toBe(DEFAULT_ADMIN_LOGIN_ERROR_MESSAGE);
  });
});
