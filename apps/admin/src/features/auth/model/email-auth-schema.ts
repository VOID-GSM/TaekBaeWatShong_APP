import { z } from 'zod';

/** 서버(`EmailAuthController`)와 같은 형식 검사. 서버는 검증 오류에 사유 문구를 주지 않아 앱에서 먼저 막는다. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_LENGTH = 255;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt 한도. 서버는 UTF-8 기준 72바이트를 넘으면 거절한다. */
const PASSWORD_MAX_BYTES = 72;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

const emailFieldSchema = z
  .string()
  .trim()
  .min(1, '이메일을 입력해 주세요.')
  .max(MAX_LENGTH, `이메일은 ${MAX_LENGTH}자 이하로 입력해 주세요.`)
  .regex(EMAIL_PATTERN, '올바른 이메일 형식이 아니에요.');

export const adminEmailLoginSchema = z.object({
  email: emailFieldSchema,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});

/**
 * 초대 코드 이메일 등록. 이미 이메일로 가입한 계정(예: 선생님 계정)이면 그 비밀번호를 넣으면 관리자로 올라간다 —
 * 서버는 이때 이름·비밀번호를 바꾸지 않는다. 초대 코드는 입력 형식을 맞춰 주는 `useInviteCodeInput` 이 따로 맡는다.
 */
export const adminEmailSignUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, '이름을 입력해 주세요.')
      .max(MAX_LENGTH, `이름은 ${MAX_LENGTH}자 이하로 입력해 주세요.`),
    email: emailFieldSchema,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 해요.`)
      .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, '비밀번호가 너무 길어요.'),
    passwordConfirm: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirm, {
    path: ['passwordConfirm'],
    message: '비밀번호가 일치하지 않아요.',
  });

export type AdminEmailLoginInput = z.input<typeof adminEmailLoginSchema>;
export type AdminEmailLoginValues = z.output<typeof adminEmailLoginSchema>;
export type AdminEmailSignUpInput = z.input<typeof adminEmailSignUpSchema>;
export type AdminEmailSignUpValues = z.output<typeof adminEmailSignUpSchema>;
