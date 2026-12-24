import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { registerAdminWithEmail } from './auth';
import {
  type AdminEmailSignUpInput,
  adminEmailSignUpSchema,
  type AdminEmailSignUpValues,
} from './email-auth-schema';
import { toAdminEmailAuthErrorMessage } from './login-error';
import { useInviteCodeInput } from './use-invite-code-input';

export interface UseAdminEmailSignUpFormOptions {
  /** 초대 코드 화면에서 넘어온 코드. 입력창에 미리 채운다. */
  initialInviteCode?: string;
}

/**
 * 초대 코드로 이메일 관리자 등록하는 폼. 성공하면 바로 로그인되어 라우트 가드가 홈으로 보낸다.
 * 초대 코드는 입력 형식(대문자·하이픈)을 맞추는 `useInviteCodeInput` 으로 받고, 나머지는 react-hook-form 으로 받는다.
 */
export function useAdminEmailSignUpForm({
  initialInviteCode = '',
}: UseAdminEmailSignUpFormOptions = {}) {
  const inviteCode = useInviteCodeInput(initialInviteCode);
  const form = useForm<AdminEmailSignUpInput, unknown, AdminEmailSignUpValues>({
    resolver: zodResolver(adminEmailSignUpSchema),
    defaultValues: { name: '', email: '', password: '', passwordConfirm: '' },
    mode: 'onSubmit',
  });
  const [inviteCodeError, setInviteCodeError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const submit = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const isCodeComplete = inviteCode.isComplete;
    setInviteCodeError(isCodeComplete ? null : '8자리 초대 코드를 입력해 주세요.');
    void form
      .handleSubmit(async ({ name, email, password }) => {
        // 다른 칸의 오류도 한 번에 보여 주도록 초대 코드는 폼 검증 뒤에 막는다.
        if (!isCodeComplete) return;
        setSubmitError(null);
        try {
          await registerAdminWithEmail({
            inviteCode: inviteCode.normalizedCode,
            name,
            email,
            password,
          });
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
    inviteCode: {
      ...inviteCode,
      onChangeText: (text: string) => {
        setInviteCodeError(null);
        setSubmitError(null);
        inviteCode.onChangeText(text);
      },
    },
    /** 형식 안내(0·O·1·I)가 있으면 그것을, 없으면 제출할 때 비어 있던 경우의 안내 */
    inviteCodeError: inviteCode.formatError ?? inviteCodeError,
    submit,
    isSubmitting: form.formState.isSubmitting,
    submitError,
    clearSubmitError: () => setSubmitError(null),
  };
}

export type AdminEmailSignUpFormModel = ReturnType<typeof useAdminEmailSignUpForm>;
