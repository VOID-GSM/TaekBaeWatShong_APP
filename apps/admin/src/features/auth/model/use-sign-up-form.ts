import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { signUpAdminWithEmail } from './auth';
import { toAdminEmailAuthErrorMessage } from './email-auth-error';
import { emailFieldSchema, nameFieldSchema, newPasswordFieldSchema } from './email-form-rules';
import {
  hasExcludedInviteCodeChars,
  INVITE_CODE_EXCLUDED_CHARS_MESSAGE,
  INVITE_CODE_LENGTH,
  normalizeInviteCode,
} from './invite-code';
import { useEmailFormSubmit } from './use-email-form-submit';

export const signUpFormSchema = z
  .object({
    name: nameFieldSchema,
    email: emailFieldSchema,
    password: newPasswordFieldSchema,
    passwordConfirm: z.string().min(1, '비밀번호를 한 번 더 입력해 주세요.'),
    /** 선택 입력. 처음 관리자로 등록할 때만 필요하다. 표시 형식('XXXX-XXXX')이어도 된다. */
    inviteCode: z
      .string()
      .refine((value) => !hasExcludedInviteCodeChars(value), INVITE_CODE_EXCLUDED_CHARS_MESSAGE)
      .refine((value) => {
        const length = normalizeInviteCode(value).length;
        return length === 0 || length === INVITE_CODE_LENGTH;
      }, `초대 코드 ${INVITE_CODE_LENGTH}자리를 모두 입력해 주세요.`),
  })
  // 다른 필드에 오류가 있어도 검사해 한 번에 보여 준다(`when`).
  .refine((values) => !values.passwordConfirm || values.password === values.passwordConfirm, {
    path: ['passwordConfirm'],
    message: '비밀번호가 서로 달라요.',
    when: () => true,
  });

export type SignUpFormValues = z.infer<typeof signUpFormSchema>;

export interface SignUpForm {
  form: UseFormReturn<SignUpFormValues>;
  /** 검증 후 가입한다. 성공하면 로그인돼 가드가 홈으로 보낸다. */
  submit: () => void;
  isSubmitting: boolean;
  /** 가입 실패 문구. 다시 제출하면 지운다. */
  error: string | null;
}

const toMessage = (error: unknown) => toAdminEmailAuthErrorMessage(error, 'signUp');

const signUp = ({ name, email, password, inviteCode }: SignUpFormValues) =>
  signUpAdminWithEmail({ name, email, password, inviteCode });

/** 관리자 이메일 가입 폼. 이메일 인증 없이 초대 코드로 관리자 계정을 만든다. */
export function useSignUpForm(): SignUpForm {
  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: { name: '', email: '', password: '', passwordConfirm: '', inviteCode: '' },
    mode: 'onBlur',
  });
  const { submit, isSubmitting, error } = useEmailFormSubmit(form, signUp, toMessage);

  return { form, submit, isSubmitting, error };
}
