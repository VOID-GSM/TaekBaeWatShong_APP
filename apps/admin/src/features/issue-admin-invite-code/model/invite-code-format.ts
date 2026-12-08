import { type AdminType, adminTypeSchema } from '@taekbae/types';

export const INVITE_MAX_USES_MIN = 1;
export const INVITE_MAX_USES_MAX = 20;

const LOCAL_DATE_TIME = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

/**
 * 'YYYY-MM-DDTHH:mm(:ss)' → '11월 27일 오후 12:00'. 형식이 다르면 원문을 돌려준다.
 * 서버 `LocalDateTime`(KST)을 그대로 보여주려고 Date 를 거치지 않고 문자열을 나눈다 — 기기 타임존에 따라 바뀌지 않게.
 */
export function formatInviteExpiresAt(expiresAt: string): string {
  const match = LOCAL_DATE_TIME.exec(expiresAt);
  if (!match) return expiresAt;

  const [month, day, hour, minute] = match.slice(1).map(Number) as [number, number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return expiresAt;

  const period = hour < 12 ? '오전' : '오후';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${month}월 ${day}일 ${period} ${displayHour}:${String(minute).padStart(2, '0')}`;
}

/**
 * 공유 메시지 한 줄. 코드 외에는 영문·숫자를 넣지 않는다 —
 * 받은 사람이 메시지를 통째로 붙여넣어도 `normalizeInviteCode` 가 코드만 남기게. 그래서 만료 시각도 넣지 않는다.
 */
export function buildInviteShareMessage(code: string): string {
  return `택배왔숑 관리자 초대 코드예요: ${code}`;
}

/** 관리자 유형 이름. 모르는 값(서버에 새로 추가된 유형)은 보여 주지 않는다. */
export const ADMIN_TYPE_LABEL: Record<AdminType, string> = {
  STAFF: '학생생활안전부',
  DRIVER: '택배기사',
};

export function formatAdminType(adminType: string | null | undefined): string | null {
  const parsed = adminTypeSchema.safeParse(adminType);
  return parsed.success ? ADMIN_TYPE_LABEL[parsed.data] : null;
}
