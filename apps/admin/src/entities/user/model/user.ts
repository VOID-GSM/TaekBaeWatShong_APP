import { userSchema } from '@taekbae/types';
import { z } from 'zod';

export const adminUserSchema = userSchema.extend({ role: z.literal('ADMIN') });

export type AdminUser = z.infer<typeof adminUserSchema>;

/**
 * 택배기사처럼 QR(`/qr`)만 쓸 수 있는 계정인지. 택배·신고·채팅 관리는 학생생활안전부(STAFF)만 할 수 있다(SERVER#66).
 * 유형이 지정되지 않은(`null`) 관리자나 모르는 유형도 서버에서 `ADMIN_STAFF` 권한이 없어 403 이므로 같이 막는다.
 * `adminType` 필드가 없으면(`undefined`: 구버전 서버, 유형을 다시 받기 전의 예전 세션) 예전처럼 막지 않는다.
 */
export function isDriverAdmin(user: Pick<AdminUser, 'adminType'> | null | undefined): boolean {
  if (!user || user.adminType === undefined) return false;
  return user.adminType !== 'STAFF';
}
