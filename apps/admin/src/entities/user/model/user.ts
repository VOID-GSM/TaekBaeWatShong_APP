import { userSchema } from '@taekbae/types';
import { z } from 'zod';

export const adminUserSchema = userSchema.extend({ role: z.literal('ADMIN') });

export type AdminUser = z.infer<typeof adminUserSchema>;

/**
 * 학생생활안전부(STAFF) 관리자인지. 택배·신고·채팅 관리는 학생생활안전부만 할 수 있고(SERVER#66), 아니면 QR(`/qr`)만 쓴다.
 * 택배기사뿐 아니라 유형이 지정되지 않은(`null`) 관리자나 모르는 유형도 서버에서 `ADMIN_STAFF` 권한이 없어 403 이므로 false 다.
 * `adminType` 필드가 없으면(`undefined`: 구버전 서버, 유형을 다시 받기 전의 예전 세션) 예전처럼 학생생활안전부로 본다.
 * 사용자 정보가 없을 때(로그인 전)도 화면을 막지 않도록 true 다 — 로그인 여부는 인증 가드가 따로 본다.
 */
export function isStaffAdmin(user: Pick<AdminUser, 'adminType'> | null | undefined): boolean {
  if (!user || user.adminType === undefined) return true;
  return user.adminType === 'STAFF';
}

/** 화면에 보여 줄 관리자 유형 이름 */
export function adminRoleLabel(user: Pick<AdminUser, 'adminType'> | null | undefined): string {
  return isStaffAdmin(user) ? '학생생활안전부' : '택배기사';
}
