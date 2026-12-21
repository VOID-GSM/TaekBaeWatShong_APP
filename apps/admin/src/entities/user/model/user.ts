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

/** 화면에 보여 줄 관리자 유형 이름. 로그인할 수 있는 관리자는 학생생활안전부뿐이다. */
export function adminRoleLabel(): string {
  return '학생생활안전부';
}
