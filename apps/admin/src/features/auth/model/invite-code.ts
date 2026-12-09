export const INVITE_CODE_LENGTH = 8;

/** 표시 형식 'XXXX-XXXX' 에서 하이픈 앞 묶음의 길이 = 표시값에서 하이픈의 위치 */
export const INVITE_CODE_GROUP_LENGTH = 4;

/** 서버는 헷갈리는 글자 0·O·1·I 를 뺀 32자로만 코드를 만든다 (#43). */
const EXCLUDED_CHARS = /[01OI]/;

export const INVITE_CODE_EXCLUDED_CHARS_MESSAGE =
  '초대 코드에는 0·O·1·I 가 없어요. 비슷한 글자로 잘못 입력하지 않았는지 확인해 주세요.';

/**
 * 영문·숫자만 남기고 대문자로 바꾼다. 예: ' k7q2-m9xa ' → 'K7Q2M9XA'.
 * 공유 메시지('택배왔숑 관리자 초대 코드예요: K7Q2-M9XA')를 통째로 붙여넣어도 코드만 남는다 —
 * 공유 메시지에는 코드 외에 영문·숫자를 넣지 않는다.
 */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/** 서버가 코드에 쓰지 않는 글자(0·O·1·I)가 들어 있는지. 들어 있으면 서버에 보내도 형식 오류로 돌아온다. */
export function hasExcludedInviteCodeChars(input: string): boolean {
  return EXCLUDED_CHARS.test(normalizeInviteCode(input));
}

/** 정규화한 코드가 정확히 8자이고 서버가 쓰지 않는 글자가 없는지 */
export function isInviteCodeComplete(input: string): boolean {
  return (
    normalizeInviteCode(input).length === INVITE_CODE_LENGTH && !hasExcludedInviteCodeChars(input)
  );
}

/** 입력창 표시용: 정규화 → 앞 8자 → 4자가 넘으면 'XXXX-XXXX'. 예: 'k7q2m' → 'K7Q2-M' */
export function formatInviteCodeInput(input: string): string {
  const code = normalizeInviteCode(input).slice(0, INVITE_CODE_LENGTH);
  if (code.length <= INVITE_CODE_GROUP_LENGTH) return code;
  return `${code.slice(0, INVITE_CODE_GROUP_LENGTH)}-${code.slice(INVITE_CODE_GROUP_LENGTH)}`;
}
