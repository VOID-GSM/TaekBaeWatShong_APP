import { z } from 'zod';

/** 메일로 받는 회원가입 인증번호 자릿수 */
export const EMAIL_VERIFICATION_CODE_LENGTH = 6;

/** 이메일로 가입할 수 있는 역할. 관리자는 관리자 앱에서 따로 가입한다. */
export const emailSignUpRoleSchema = z.enum(['STUDENT', 'TEACHER']);

/** `POST /auth/email/verification` 응답 */
export const emailVerificationSendResponseSchema = z.object({
  /** 인증번호 유효 시간(초) */
  expiresInSeconds: z.number(),
  /** 같은 이메일로 다시 받을 수 있을 때까지 남은 시간(초) */
  resendAvailableInSeconds: z.number(),
});

/** `POST /auth/email/signup` 요청. 학생은 학번(4자리)이 필수이고, 선생님은 보내지 않는다. */
export const emailSignUpRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
  name: z.string(),
  role: emailSignUpRoleSchema,
  studentNumber: z.string().optional(),
});

/** `POST /auth/email/login` 요청 */
export const emailLoginRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

export type EmailSignUpRole = z.infer<typeof emailSignUpRoleSchema>;
export type EmailVerificationSendResponse = z.infer<typeof emailVerificationSendResponseSchema>;
export type EmailSignUpRequest = z.infer<typeof emailSignUpRequestSchema>;
export type EmailLoginRequest = z.infer<typeof emailLoginRequestSchema>;
