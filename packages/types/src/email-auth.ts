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

/** `POST /auth/email/verification/confirm` 응답 */
export const emailVerificationConfirmResponseSchema = z.object({
  /** 가입할 때 `verificationToken` 으로 보내는 일회용 토큰 */
  signUpToken: z.string().min(1),
  /** 이 토큰으로 가입할 수 있는 남은 시간(초) */
  expiresInSeconds: z.number(),
});

/** `POST /auth/email/signup` 요청. 학생은 학번(4자리)이 필수이고, 선생님은 보내지 않는다. */
export const emailSignUpRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
  name: z.string(),
  role: emailSignUpRoleSchema,
  studentNumber: z.string().optional(),
  /** 인증번호 확인 때 받은 `signUpToken` */
  verificationToken: z.string(),
});

/** `POST /auth/email/login` 요청 */
export const emailLoginRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
});

/**
 * `POST /auth/email/admin/signup` 요청. 새 이메일이면 관리자 계정을 만들고, 이미 이메일로 가입한 계정이면
 * 비밀번호가 맞을 때 관리자로 올린다. 처음 등록할 때는 초대 코드가 있어야 한다(이미 관리자면 없어도 된다).
 */
export const adminEmailSignUpRequestSchema = z.object({
  email: z.string(),
  password: z.string(),
  name: z.string(),
  inviteCode: z.string().optional(),
});

export type EmailSignUpRole = z.infer<typeof emailSignUpRoleSchema>;
export type EmailVerificationSendResponse = z.infer<typeof emailVerificationSendResponseSchema>;
export type EmailVerificationConfirmResponse = z.infer<
  typeof emailVerificationConfirmResponseSchema
>;
export type EmailSignUpRequest = z.infer<typeof emailSignUpRequestSchema>;
export type EmailLoginRequest = z.infer<typeof emailLoginRequestSchema>;
export type AdminEmailSignUpRequest = z.infer<typeof adminEmailSignUpRequestSchema>;
