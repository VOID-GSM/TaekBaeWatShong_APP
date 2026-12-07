export const INVITE_CODE_LENGTH = 8;

const DISPLAY_GROUP_LENGTH = 4;

/**
 * 영문·숫자만 남기고 대문자로 바꾼다. 예: ' k7q2-m9xa ' → 'K7Q2M9XA'.
 * 공유 메시지('택배왔숑 관리자 초대 코드예요: K7Q2-M9XA')를 통째로 붙여넣어도 코드만 남는다 —
 * 공유 메시지에는 코드 외에 영문·숫자를 넣지 않는다.
 */
export function normalizeInviteCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/** 정규화한 코드가 정확히 8자인지 */
export function isInviteCodeComplete(input: string): boolean {
  return normalizeInviteCode(input).length === INVITE_CODE_LENGTH;
}

/** 입력창 표시용: 정규화 → 앞 8자 → 4자가 넘으면 'XXXX-XXXX'. 예: 'k7q2m' → 'K7Q2-M' */
export function formatInviteCodeInput(input: string): string {
  const code = normalizeInviteCode(input).slice(0, INVITE_CODE_LENGTH);
  if (code.length <= DISPLAY_GROUP_LENGTH) return code;
  return `${code.slice(0, DISPLAY_GROUP_LENGTH)}-${code.slice(DISPLAY_GROUP_LENGTH)}`;
}
