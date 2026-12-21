import { userSchema } from '@taekbae/types';
import { z } from 'zod';

export const adminUserSchema = userSchema.extend({ role: z.literal('ADMIN') });

export type AdminUser = z.infer<typeof adminUserSchema>;

/**
 * 학생생활안전부(STAFF) 관리자인지. 관리자 앱은 학생생활안전부만 쓴다 — 아니면 로그인을 막는다(`loginAdmin`).
 * 택배기사뿐 아니라 유형이 지정되지 않은(`null`) 관리자나 모르는 유형도 서버에서 `ADMIN_STAFF` 권한이 없어 403 이므로 false 다.
 * `adminType` 필드가 없으면(`undefined`: 구버전 서버, 유형을 다시 받기 전의 예전 세션) 예전처럼 학생생활안전부로 본다.
 */
export function isStaffAdmin(user: Pick<AdminUser, 'adminType'> | null | undefined): boolean {
  if (!user || user.adminType === undefined) return true;
  return user.adminType === 'STAFF';
}

/**
 * VOID(서비스 개발팀) 팀 계정인지. 팀 계정도 학생생활안전부(STAFF)로 로그인하지만 학생생활안전부 전용 기능은 쓰지 않는다.
 * 서버가 `voidTeam` 을 보내지 않으면(구버전 서버·예전 세션) false — 지금처럼 학생생활안전부로 본다.
 */
export function isVoidTeamAdmin(user: Pick<AdminUser, 'voidTeam'> | null | undefined): boolean {
  return user?.voidTeam === true;
}

/**
 * 관리자 초대 코드를 발급할 수 있는지(서버는 첫 관리자 계정만 허용한다).
 * 서버가 값을 보내지 않으면(구버전) 알 수 없어 메뉴를 보여 주고, 발급할 때 서버의 403 문구로 알린다.
 */
export function canIssueAdminInviteCode(
  user: Pick<AdminUser, 'canIssueAdminInviteCode'> | null | undefined,
): boolean {
  return user?.canIssueAdminInviteCode !== false;
}

/** 화면에 보여 줄 관리자 유형 이름. 로그인할 수 있는 관리자는 학생생활안전부와 VOID 팀 계정이다. */
export function adminRoleLabel(user: Pick<AdminUser, 'voidTeam'> | null | undefined): string {
  return isVoidTeamAdmin(user) ? 'VOID 팀' : '학생생활안전부';
}
