import { emailSignUpRoleSchema } from '@taekbae/types';
import { z } from 'zod';

/** 서버(`EmailAuthController`)와 같은 형식 검사. 서버는 검증 오류에 사유 문구를 주지 않아 앱에서 먼저 막는다. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_LENGTH = 255;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt 한도. 서버는 UTF-8 기준 72바이트를 넘으면 거절한다. */
const PASSWORD_MAX_BYTES = 72;
export const STUDENT_NUMBER_LENGTH = 4;

const byteLength = (value: string) => new TextEncoder().encode(value).length;

export const emailFieldSchema = z
  .string()
  .trim()
  .min(1, '이메일을 입력해 주세요.')
  .max(MAX_LENGTH, `이메일은 ${MAX_LENGTH}자 이하로 입력해 주세요.`)
  .regex(EMAIL_PATTERN, '올바른 이메일 형식이 아니에요.');

export const emailLoginSchema = z.object({
  email: emailFieldSchema,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});

export const emailSignUpSchema = z
  .object({
    email: emailFieldSchema,
    role: emailSignUpRoleSchema,
    name: z
      .string()
      .trim()
      .min(1, '이름을 입력해 주세요.')
      .max(MAX_LENGTH, `이름은 ${MAX_LENGTH}자 이하로 입력해 주세요.`),
    studentNumber: z.string(),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 해요.`)
      .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, '비밀번호가 너무 길어요.'),
    passwordConfirm: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.role === 'STUDENT' && !/^\d{4}$/.test(values.studentNumber)) {
      ctx.addIssue({
        code: 'custom',
        path: ['studentNumber'],
        message: `학번 ${STUDENT_NUMBER_LENGTH}자리를 입력해 주세요.`,
      });
    }
    if (values.password !== values.passwordConfirm) {
      ctx.addIssue({
        code: 'custom',
        path: ['passwordConfirm'],
        message: '비밀번호가 일치하지 않아요.',
      });
    }
  });

export type EmailLoginInput = z.input<typeof emailLoginSchema>;
export type EmailLoginValues = z.output<typeof emailLoginSchema>;
export type EmailSignUpInput = z.input<typeof emailSignUpSchema>;
export type EmailSignUpValues = z.output<typeof emailSignUpSchema>;
