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
  /**
   * VOID(서비스 개발팀) 팀 계정인지. 이 계정도 `ADMIN`·`STAFF` 라 이 값으로만 학생생활안전부와 구분된다(SERVER#128).
   * 서버가 아직 보내지 않거나(구버전) 예전 세션이면 없다 — 없으면 학생생활안전부로 본다.
   */
  voidTeam: z.boolean().nullish(),
  /** 관리자 초대 코드를 발급할 수 있는지(서버는 첫 관리자 계정만 허용, SERVER#128). 없으면(구버전) 알 수 없다. */
  canIssueAdminInviteCode: z.boolean().nullish(),
});

/**
 * 토큰 응답 — `GET /auth/token`(소셜 로그인 코드 교환), `POST /auth/email/*`(이메일 로그인·가입).
 * `refreshToken` 은 이메일 로그인·가입이 준다. 소셜 코드 교환은 안 줄 수 있어 선택이다(아직 저장·갱신에 쓰지 않는다).
 */
export const tokenResponseSchema = z.object({
  token: z.string().min(1),
  refreshToken: z.string().min(1).optional(),
});

/** `POST /auth/email/verification` 응답. 인증번호 유효 시간과 다시 받을 수 있을 때까지 남은 시간(초). */
export const emailVerificationSendResponseSchema = z.object({
  expiresInSeconds: z.number(),
  resendAvailableInSeconds: z.number(),
});

/** `POST /auth/email/login`, `POST /auth/email/admin/login` 요청 바디. */
export interface EmailLoginRequest {
  email: string;
  password: string;
}

/** `POST /auth/email/verification/confirm` 요청 바디. `code` 는 6자리 숫자. */
export interface EmailVerificationConfirmRequest {
  email: string;
  code: string;
}

/** `POST /auth/email/signup` 요청 바디. 학생은 `studentNumber`(4자리 숫자)가 필수, 선생님은 보내지 않는다. */
export interface EmailSignUpRequest {
  email: string;
  password: string;
  name: string;
  role: 'STUDENT' | 'TEACHER';
  studentNumber?: string;
}

/** `POST /auth/email/admin/signup` 요청 바디. 이미 관리자인 계정이 아니면 `inviteCode` 가 필요하다. */
export interface AdminEmailSignUpRequest {
  email: string;
  password: string;
  name: string;
  inviteCode?: string;
}

export type UserRole = z.infer<typeof userRoleSchema>;
export type AdminType = z.infer<typeof adminTypeSchema>;
export type User = z.infer<typeof userSchema>;
export type TokenResponse = z.infer<typeof tokenResponseSchema>;
export type EmailVerificationSendResponse = z.infer<typeof emailVerificationSendResponseSchema>;
