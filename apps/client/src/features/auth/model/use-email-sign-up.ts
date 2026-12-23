import { zodResolver } from '@hookform/resolvers/zod';
import { confirmEmailVerification, resolveApiBaseUrl, sendEmailVerification } from '@taekbae/api';
import { useEffect, useRef, useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';

import { signUpWithEmail } from './auth';
import { type EmailAuthAction, toEmailAuthErrorMessage } from './email-auth-error';
import { emailSignUpFormSchema, type EmailSignUpFormValues } from './email-sign-up-form';

export type EmailSignUpStep = 'email' | 'code' | 'profile';

export interface EmailSignUp {
  step: EmailSignUpStep;
  form: UseFormReturn<EmailSignUpFormValues>;
  /** email 단계: 이메일 검사 후 인증번호를 보내고 code 단계로. code 단계: 같은 이메일로 다시 보낸다. */
  sendCode: () => void;
  isSending: boolean;
  /** 인증번호를 다시 받을 수 있을 때까지 남은 초. 0 이면 다시 받을 수 있다. */
  resendIn: number;
  /** 인증번호가 만료될 때까지 남은 초. */
  codeExpiresIn: number;
  /** 인증번호를 확인하고 profile 단계로. */
  confirmCode: () => void;
  isConfirming: boolean;
  /** 프로필까지 검사하고 가입한다. 성공하면 로그인돼 가드가 약관·홈으로 보낸다. */
  submit: () => void;
  isSubmitting: boolean;
  /** email 단계로 돌아가 이메일을 다시 입력한다. 받은 인증번호·확인 결과는 버린다. */
  changeEmail: () => void;
  /** 지금 단계의 실패 문구. 다음 동작을 시작하면 지운다. */
  error: string | null;
}

type PendingAction = 'send' | 'confirm' | 'submit';

interface CodeDeadlines {
  /** 다시 받을 수 있는 시각(ms) */
  resendAt: number;
  /** 인증번호가 만료되는 시각(ms) */
  expiresAt: number;
}

const DEFAULT_VALUES: EmailSignUpFormValues = {
  email: '',
  code: '',
  name: '',
  role: 'STUDENT',
  studentNumber: '',
  password: '',
  passwordConfirm: '',
};

const TICK_MS = 1000;

function secondsUntil(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** 이메일 회원가입 단계 상태. 이메일 인증(발송·확인) → 프로필 입력 → 가입. */
export function useEmailSignUp(): EmailSignUp {
  const form = useForm<EmailSignUpFormValues>({
    resolver: zodResolver(emailSignUpFormSchema),
    defaultValues: DEFAULT_VALUES,
    mode: 'onBlur',
  });
  const [step, setStep] = useState<EmailSignUpStep>('email');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deadlines, setDeadlines] = useState<CodeDeadlines | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // 인증번호를 보낸 이메일. 입력창 값이 바뀌어도 확인·가입은 이 이메일로 한다.
  const sentEmailRef = useRef('');
  // 같은 프레임에 두 번 눌려도 요청은 하나만 보낸다(상태 값은 다음 렌더에야 바뀐다).
  const inFlightRef = useRef(false);
  // 단계를 되돌린 뒤 늦게 끝난 요청이 화면을 바꾸지 않게 한다.
  const generationRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 남은 시간 표시용. 두 시각이 모두 지나면 멈춘다.
  const lastDeadline = deadlines ? Math.max(deadlines.resendAt, deadlines.expiresAt) : 0;
  const isTicking = lastDeadline > now;
  useEffect(() => {
    if (!isTicking) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [isTicking]);

  const resendIn = deadlines ? secondsUntil(deadlines.resendAt, now) : 0;
  const codeExpiresIn = deadlines ? secondsUntil(deadlines.expiresAt, now) : 0;

  /** 요청 하나를 실행한다. 실패 문구는 단계에 맞게 바꿔 `error` 로 보여 준다. */
  const run = async (
    action: PendingAction,
    errorAction: EmailAuthAction,
    task: () => Promise<void>,
  ): Promise<void> => {
    const generation = generationRef.current;
    const isCurrent = () => isMountedRef.current && generation === generationRef.current;
    setPending(action);
    setError(null);
    try {
      await task();
    } catch (cause) {
      if (isCurrent()) setError(toEmailAuthErrorMessage(cause, errorAction));
    } finally {
      if (isMountedRef.current) setPending(null);
    }
  };

  /** 이전 요청이 끝나지 않았으면 무시하고, 끝나면 잠금을 푼다. */
  const guard = (start: () => Promise<void>) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    void start().finally(() => {
      inFlightRef.current = false;
    });
  };

  const requestCode = (email: string) =>
    run('send', 'sendCode', async () => {
      const generation = generationRef.current;
      const result = await sendEmailVerification(getBaseUrl(), email);
      if (!isMountedRef.current || generation !== generationRef.current) return;
      const sentAt = Date.now();
      sentEmailRef.current = email;
      setNow(sentAt);
      setDeadlines({
        resendAt: sentAt + result.resendAvailableInSeconds * 1000,
        expiresAt: sentAt + result.expiresInSeconds * 1000,
      });
      // 다시 받으면 이전 인증번호는 쓸 수 없다.
      form.setValue('code', '');
      form.clearErrors('code');
      setStep('code');
    });

  const sendCode = () =>
    guard(async () => {
      if (step === 'email') {
        if (!(await form.trigger('email'))) return;
        await requestCode(form.getValues('email').trim());
        return;
      }
      if (step === 'code' && resendIn === 0) {
        await requestCode(sentEmailRef.current);
      }
    });

  const confirmCode = () =>
    guard(async () => {
      if (step !== 'code' || !(await form.trigger('code'))) return;
      const code = form.getValues('code').trim();
      await run('confirm', 'confirmCode', async () => {
        const generation = generationRef.current;
        await confirmEmailVerification(getBaseUrl(), { email: sentEmailRef.current, code });
        if (isMountedRef.current && generation === generationRef.current) setStep('profile');
      });
    });

  const submit = () =>
    guard(async () => {
      if (step !== 'profile') return;
      await form.handleSubmit((values) =>
        run('submit', 'signUp', () =>
          signUpWithEmail({
            email: sentEmailRef.current,
            password: values.password,
            name: values.name,
            role: values.role,
            studentNumber: values.role === 'STUDENT' ? values.studentNumber : undefined,
          }),
        ),
      )();
    });

  const changeEmail = () => {
    generationRef.current += 1;
    sentEmailRef.current = '';
    setDeadlines(null);
    setError(null);
    form.setValue('code', '');
    form.clearErrors('code');
    setStep('email');
  };

  return {
    step,
    form,
    sendCode,
    isSending: pending === 'send',
    resendIn,
    codeExpiresIn,
    confirmCode,
    isConfirming: pending === 'confirm',
    submit,
    isSubmitting: pending === 'submit',
    changeEmail,
    error,
  };
}

function getBaseUrl(): string {
  return resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
}
