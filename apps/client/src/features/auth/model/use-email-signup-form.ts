import { zodResolver } from '@hookform/resolvers/zod';
import { EMAIL_VERIFICATION_CODE_LENGTH } from '@taekbae/types';
import { useRef, useState } from 'react';
import { type DefaultValues, useForm } from 'react-hook-form';

import { SignUpCompletedError, signUpWithEmail } from './auth';
import { toAuthErrorMessage } from './auth-error-message';
import {
  type EmailSignUpInput,
  emailSignUpSchema,
  type EmailSignUpValues,
} from './email-auth-schema';
import { confirmSignUpCode, requestSignUpCode } from './email-verification';

/**
 * 인증번호를 받은 이메일과 그 상태. 이메일을 바꾸면 처음(`idle`)으로 돌아간다.
 * `signUpToken` 은 인증번호를 맞힌 사람만 받는 일회용 토큰으로, 가입할 때 서버에 낸다.
 * 이 토큰도 `expiresAt`(인증 후 30분)이 지나면 서버가 받지 않으므로 다시 인증해야 한다.
 */
export type EmailVerificationState =
  | { step: 'idle' }
  | { step: 'sent'; email: string; expiresAt: number; resendAvailableAt: number }
  | { step: 'verified'; email: string; signUpToken: string; expiresAt: number };

const DEFAULT_VALUES: DefaultValues<EmailSignUpInput> = {
  email: '',
  role: undefined,
  name: '',
  studentNumber: '',
  password: '',
  passwordConfirm: '',
};

export interface UseEmailSignUpFormOptions {
  /** 서버에는 가입됐지만 로그인 상태를 만들지 못했을 때. 화면은 이 이메일로 로그인하게 안내한다. */
  onSignedUpWithoutLogin?: (email: string) => void;
}

/**
 * 이메일 회원가입 폼. 인증번호를 받아 확인한 이메일로만 가입할 수 있다.
 * 가입에 성공하면 바로 로그인되어 라우트 가드가 다음 화면(약관 동의)으로 보낸다.
 */
export function useEmailSignUpForm({ onSignedUpWithoutLogin }: UseEmailSignUpFormOptions = {}) {
  const form = useForm<EmailSignUpInput, unknown, EmailSignUpValues>({
    resolver: zodResolver(emailSignUpSchema),
    defaultValues: DEFAULT_VALUES,
    mode: 'onSubmit',
  });
  const [verification, setVerification] = useState<EmailVerificationState>({ step: 'idle' });
  const [code, setCode] = useState('');
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isConfirmingCode, setIsConfirmingCode] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const busyRef = useRef(false);

  /** 버튼 연타·키보드 제출이 겹쳐도 요청은 하나만 보낸다. */
  const runExclusive = async (task: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await task();
    } finally {
      busyRef.current = false;
    }
  };

  const sendCode = () =>
    runExclusive(async () => {
      if (!(await form.trigger('email'))) return;
      const email = form.getValues('email').trim();
      setVerificationError(null);
      setIsSendingCode(true);
      try {
        const sent = await requestSignUpCode(email);
        const now = Date.now();
        setVerification({
          step: 'sent',
          email,
          expiresAt: now + sent.expiresInSeconds * 1000,
          resendAvailableAt: now + sent.resendAvailableInSeconds * 1000,
        });
        setCode('');
      } catch (error) {
        setVerificationError(toAuthErrorMessage(error));
      } finally {
        setIsSendingCode(false);
      }
    });

  const confirmCode = () =>
    runExclusive(async () => {
      if (verification.step !== 'sent') return;
      if (code.length !== EMAIL_VERIFICATION_CODE_LENGTH) {
        setVerificationError(`인증번호 ${EMAIL_VERIFICATION_CODE_LENGTH}자리를 입력해 주세요.`);
        return;
      }
      setVerificationError(null);
      setIsConfirmingCode(true);
      try {
        const confirmed = await confirmSignUpCode(verification.email, code);
        setVerification({
          step: 'verified',
          email: verification.email,
          signUpToken: confirmed.signUpToken,
          expiresAt: Date.now() + confirmed.expiresInSeconds * 1000,
        });
      } catch (error) {
        setVerificationError(toAuthErrorMessage(error));
      } finally {
        setIsConfirmingCode(false);
      }
    });

  /** 인증을 처음부터 다시 한다. 가입 토큰이 만료됐거나 다른 이메일로 가입하고 싶을 때. */
  const restartVerification = () => {
    setVerification({ step: 'idle' });
    setCode('');
    setVerificationError(null);
    setSubmitError(null);
  };

  /** 이메일 입력이 바뀌면 받은 인증번호·인증 결과는 더 이상 이 이메일 것이 아니다. */
  const onEmailChange = (email: string) => {
    if (verification.step !== 'idle' && verification.email !== email.trim()) {
      setVerification({ step: 'idle' });
      setCode('');
      setVerificationError(null);
    }
    setSubmitError(null);
  };

  const submit = () =>
    runExclusive(async () => {
      setSubmitError(null);
      await form.handleSubmit(async (values) => {
        if (verification.step !== 'verified' || verification.email !== values.email) {
          setSubmitError('이메일 인증을 먼저 완료해 주세요.');
          return;
        }
        if (verification.expiresAt <= Date.now()) {
          // 만료된 가입 토큰으로 보내면 서버가 거절할 뿐이니, 바로 다시 인증하게 처음으로 돌린다.
          restartVerification();
          setVerificationError('이메일 인증 후 시간이 오래 지났어요. 인증번호를 다시 받아 주세요.');
          return;
        }
        try {
          await signUpWithEmail({
            email: values.email,
            password: values.password,
            name: values.name,
            role: values.role,
            studentNumber: values.role === 'STUDENT' ? values.studentNumber : undefined,
            verificationToken: verification.signUpToken,
          });
        } catch (error) {
          if (error instanceof SignUpCompletedError && onSignedUpWithoutLogin) {
            onSignedUpWithoutLogin(values.email);
            return;
          }
          setSubmitError(toAuthErrorMessage(error));
        }
      })();
    });

  return {
    control: form.control,
    verification,
    code,
    setCode: (value: string) => {
      setCode(value.replace(/\D/g, '').slice(0, EMAIL_VERIFICATION_CODE_LENGTH));
      setVerificationError(null);
    },
    sendCode,
    confirmCode,
    onEmailChange,
    restartVerification,
    isSendingCode,
    isConfirmingCode,
    verificationError,
    submit,
    isSubmitting: form.formState.isSubmitting,
    submitError,
  };
}

export type EmailSignUpForm = ReturnType<typeof useEmailSignUpForm>;
