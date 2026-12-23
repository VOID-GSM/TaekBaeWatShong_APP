import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { loginAdminWithEmail } from './auth';
import { toAdminEmailAuthErrorMessage } from './email-auth-error';
import { emailFieldSchema } from './email-form-rules';
import { useEmailFormSubmit } from './use-email-form-submit';

export const adminEmailLoginFormSchema = z.object({
  email: emailFieldSchema,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});

export type AdminEmailLoginFormValues = z.infer<typeof adminEmailLoginFormSchema>;

export interface AdminEmailLogin {
  form: UseFormReturn<AdminEmailLoginFormValues>;
  /** 검증 후 로그인한다. 성공하면 가드가 홈으로 보낸다. */
  submit: () => void;
  isSubmitting: boolean;
  /** 로그인 실패 문구. 소셜 로그인 문구(store.error)와 따로 이 훅이 들고 있다. */
  error: string | null;
}

// loginAdminWithEmail 이 이미 사용자용 문구로 바꿔 던진다. 같은 규칙이라 다시 거쳐도 문구는 그대로다.
const toMessage = (error: unknown) => toAdminEmailAuthErrorMessage(error, 'login');

/** 관리자 이메일 로그인 폼. */
export function useAdminEmailLogin(): AdminEmailLogin {
  const form = useForm<AdminEmailLoginFormValues>({
    resolver: zodResolver(adminEmailLoginFormSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  });
  const { submit, isSubmitting, error } = useEmailFormSubmit(form, loginAdminWithEmail, toMessage);

  return { form, submit, isSubmitting, error };
}
