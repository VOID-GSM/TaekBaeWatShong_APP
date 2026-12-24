import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { loginWithEmail } from './auth';
import { toAuthErrorMessage } from './auth-error-message';
import { type EmailLoginInput, emailLoginSchema, type EmailLoginValues } from './email-auth-schema';

export interface UseEmailLoginFormOptions {
  /** 미리 채울 이메일(가입 직후 로그인하게 보낸 경우 등) */
  initialEmail?: string;
}

/** 이메일·비밀번호 로그인 폼. 성공하면 세션이 생겨 라우트 가드가 다음 화면으로 보낸다. */
export function useEmailLoginForm({ initialEmail = '' }: UseEmailLoginFormOptions = {}) {
  const form = useForm<EmailLoginInput, unknown, EmailLoginValues>({
    resolver: zodResolver(emailLoginSchema),
    defaultValues: { email: initialEmail, password: '' },
    mode: 'onSubmit',
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  // 키보드 '완료'로도 제출되므로 연타를 ref 로 막는다(formState.isSubmitting 은 다음 렌더에야 바뀐다).
  const submittingRef = useRef(false);

  const submit = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    void form
      .handleSubmit(async ({ email, password }) => {
        setSubmitError(null);
        try {
          await loginWithEmail(email, password);
        } catch (error) {
          setSubmitError(toAuthErrorMessage(error));
        }
      })()
      .finally(() => {
        submittingRef.current = false;
      });
  };

  return {
    control: form.control,
    submit,
    isSubmitting: form.formState.isSubmitting,
    submitError,
    clearSubmitError: () => setSubmitError(null),
  };
}
