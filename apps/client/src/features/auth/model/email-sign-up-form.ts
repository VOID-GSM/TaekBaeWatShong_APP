import { z } from 'zod';

import { emailFieldSchema, nameFieldSchema, newPasswordFieldSchema } from './email-form-rules';

const VERIFICATION_CODE_PATTERN = /^\d{6}$/;
const STUDENT_NUMBER_PATTERN = /^\d{4}$/;

export const EMAIL_SIGN_UP_ROLES = ['STUDENT', 'TEACHER'] as const;

/**
 * 이메일 회원가입 폼(이메일 → 인증번호 → 프로필 세 단계를 한 폼으로).
 * 단계마다 그 단계 필드만 `trigger` 로 검사하고, 마지막 제출 때 전체를 검사한다.
 */
export const emailSignUpFormSchema = z
  .object({
    email: emailFieldSchema,
    code: z
      .string()
      .trim()
      .regex(VERIFICATION_CODE_PATTERN, '인증번호 6자리 숫자를 입력해 주세요.'),
    name: nameFieldSchema,
    role: z.enum(EMAIL_SIGN_UP_ROLES),
    /** 학생만 검사한다. 선생님이면 비워 두고 보내지 않는다. */
    studentNumber: z.string().trim(),
    password: newPasswordFieldSchema,
    passwordConfirm: z.string().min(1, '비밀번호를 한 번 더 입력해 주세요.'),
  })
  // 다른 필드에 오류가 있어도 검사해 한 번에 보여 준다(`when`). 폼 값은 항상 문자열이라 그대로 읽어도 된다.
  .refine(
    (values) => values.role !== 'STUDENT' || STUDENT_NUMBER_PATTERN.test(values.studentNumber),
    {
      path: ['studentNumber'],
      message: '학번 4자리 숫자를 입력해 주세요. (예: 2104)',
      when: () => true,
    },
  )
  .refine((values) => !values.passwordConfirm || values.password === values.passwordConfirm, {
    path: ['passwordConfirm'],
    message: '비밀번호가 서로 달라요.',
    when: () => true,
  });

export type EmailSignUpFormValues = z.infer<typeof emailSignUpFormSchema>;
