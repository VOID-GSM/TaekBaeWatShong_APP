import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { loginWithEmail } from './auth';
import { toEmailAuthErrorMessage } from './email-auth-error';
import { emailFieldSchema } from './email-form-rules';

export const emailLoginFormSchema = z.object({
  email: emailFieldSchema,
  password: z.string().min(1, '비밀번호를 입력해 주세요.'),
});

export type EmailLoginFormValues = z.infer<typeof emailLoginFormSchema>;

export interface EmailLogin {
  form: UseFormReturn<EmailLoginFormValues>;
  /** 검증 후 로그인한다. 성공하면 가드가 약관·홈으로 보낸다. */
  submit: () => void;
  isSubmitting: boolean;
  /** 로그인 실패 문구. 다시 제출하면 지운다. */
  error: string | null;
}

/** 이메일 로그인 폼. 실패 문구는 DataGSM 로그인(store.error)과 따로 이 훅이 들고 있다. */
export function useEmailLogin(): EmailLogin {
  const form = useForm<EmailLoginFormValues>({
    resolver: zodResolver(emailLoginFormSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 성공하면 가드가 화면을 바꿔 이 훅이 사라진다 — 그 뒤에 상태를 바꾸지 않는다.
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 같은 프레임에 두 번 눌려도 한 번만 보낸다(상태 값은 다음 렌더에야 바뀐다).
  const inFlightRef = useRef(false);

  const submit = () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    void form
      .handleSubmit(async (values) => {
        setIsSubmitting(true);
        setError(null);
        try {
          await loginWithEmail(values);
        } catch (cause) {
          // loginWithEmail 이 이미 사용자용 문구로 바꿔 던진다. 같은 규칙이라 다시 거쳐도 문구는 그대로다.
          if (isMountedRef.current) setError(toEmailAuthErrorMessage(cause, 'login'));
        } finally {
          if (isMountedRef.current) setIsSubmitting(false);
        }
      })()
      .finally(() => {
        inFlightRef.current = false;
      });
  };

  return { form, submit, isSubmitting, error };
}
