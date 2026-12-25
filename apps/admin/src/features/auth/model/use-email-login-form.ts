import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { loginAdminWithEmail } from './auth';
import {
  type AdminEmailLoginInput,
  adminEmailLoginSchema,
  type AdminEmailLoginValues,
} from './email-auth-schema';
import { toAdminEmailAuthErrorMessage } from './login-error';

/** 관리자 이메일·비밀번호 로그인 폼. 성공하면 세션이 생겨 라우트 가드가 홈으로 보낸다. */
export function useAdminEmailLoginForm() {
  const form = useForm<AdminEmailLoginInput, unknown, AdminEmailLoginValues>({
    resolver: zodResolver(adminEmailLoginSchema),
    defaultValues: { email: '', password: '' },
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
          await loginAdminWithEmail(email, password);
        } catch (error) {
          setSubmitError(toAdminEmailAuthErrorMessage(error));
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

export type AdminEmailLoginFormModel = ReturnType<typeof useAdminEmailLoginForm>;
