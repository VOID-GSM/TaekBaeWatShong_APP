import { toAdminLoginErrorMessage } from '../login-error';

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
      '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없어요. 다른 계정으로 시도해 주세요.',
    ],
  ])('서버 문구 %j 를 앱 문구로 바꾼다', (server, app) => {
    expect(toAdminLoginErrorMessage(server)).toBe(app);
  });

  it.each([
    ['관리자 계정이 아닙니다.', '관리자로 등록되지 않은 계정이에요'],
    ['  관리자 계정이 아닙니다  ', '관리자로 등록되지 않은 계정이에요'],
    ['초대 코드 형식이 올바르지 않습니다', '초대 코드 형식이 맞지 않아요'],
    [' 초대 코드 형식이 올바르지 않습니다. ', '초대 코드 형식이 맞지 않아요'],
    [
      '이메일로 가입한 계정은 소셜 로그인으로 관리자 등록을 할 수 없습니다. 이메일 관리자 가입에서 초대 코드를 입력해주세요.',
      '이메일로 가입한 계정은 소셜 로그인으로',
    ],
  ])('끝 마침표·앞뒤 공백이 달라도 %j 를 매핑한다', (server, expected) => {
    expect(toAdminLoginErrorMessage(server)).toContain(expected);
  });

  it('모르는 문구는 원문을 그대로 돌려준다', () => {
    expect(toAdminLoginErrorMessage('알 수 없는 오류가 발생했습니다.')).toBe(
      '알 수 없는 오류가 발생했습니다.',
    );
  });

  it('Apple 로그인이 관리자 계정이 아니라서 실패하면 이메일 가리기 안내를 먼저 보여 준다', () => {
    expect(toAdminLoginErrorMessage('관리자 계정이 아닙니다', 'apple')).toContain(
      "'나의 이메일 가리기'",
    );
  });

  it('Apple 이 아닌 로그인이나 다른 실패에는 기존 문구를 쓴다', () => {
    expect(toAdminLoginErrorMessage('관리자 계정이 아닙니다', 'google')).toBe(
      toAdminLoginErrorMessage('관리자 계정이 아닙니다'),
    );
    expect(toAdminLoginErrorMessage('초대 코드 형식이 올바르지 않습니다.', 'apple')).toBe(
      '초대 코드 형식이 맞지 않아요. 8자리 코드를 다시 확인해 주세요.',
    );
  });
});
