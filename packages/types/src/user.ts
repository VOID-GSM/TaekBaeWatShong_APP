import { z } from 'zod';

export const userRoleSchema = z.enum(['STUDENT', 'TEACHER', 'ADMIN']);

/**
 * 관리자(`ADMIN`) 유형. STAFF: 학생생활안전부, DRIVER: 택배기사. 학생·선생님은 `null`.
 * 응답에서는 문자열로 받는다(`userSchema.adminType` 참고). 초대 코드 발급 요청처럼 보낼 때 쓴다.
 */
export const adminTypeSchema = z.enum(['STAFF', 'DRIVER']);

/** `GET /api/users/me` 응답. */
export const userSchema = z.object({
  id: z.number(),
  email: z.string().min(1),
  name: z.string().min(1),
  role: userRoleSchema,
  /**
   * 관리자 유형. 알려진 값은 `adminTypeSchema`. 서버에 값이 추가돼도 로그인이 막히지 않게 문자열로 받고,
   * 이 필드가 없던 구버전 서버 응답·저장된 세션도 받도록 생략을 허용한다.
   */
  adminType: z.string().nullish(),
});

/** `GET /auth/token` 응답. */
export const tokenResponseSchema = z.object({
  token: z.string().min(1),
});

export type UserRole = z.infer<typeof userRoleSchema>;
export type AdminType = z.infer<typeof adminTypeSchema>;
export type User = z.infer<typeof userSchema>;
export type TokenResponse = z.infer<typeof tokenResponseSchema>;
