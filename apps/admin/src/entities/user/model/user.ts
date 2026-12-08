import { userSchema } from '@taekbae/types';
import { z } from 'zod';

export const adminUserSchema = userSchema.extend({ role: z.literal('ADMIN') });

export type AdminUser = z.infer<typeof adminUserSchema>;

/**
 * 택배기사 계정인지. 택배기사는 QR(`/qr`)만 쓸 수 있고, 택배·신고·채팅 관리는 학생생활안전부(STAFF)만 할 수 있다(SERVER#66).
 * 유형을 모르면(구버전 서버, 새로 추가된 값) 택배기사로 보지 않는다 — 막힌 기능은 서버가 403 으로 거른다.
 */
export function isDriverAdmin(user: Pick<AdminUser, 'adminType'> | null | undefined): boolean {
  return user?.adminType === 'DRIVER';
}
