import { AuthError } from '@taekbae/api';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useController } from 'react-hook-form';

import { SignUpCompletedError, signUpWithEmail } from '../auth';
import type { EmailSignUpInput } from '../email-auth-schema';
import { confirmSignUpCode, requestSignUpCode } from '../email-verification';
import { useEmailSignUpForm } from '../use-email-signup-form';

jest.mock('../auth', () => {
  class MockSignUpCompletedError extends Error {}
  return { signUpWithEmail: jest.fn(), SignUpCompletedError: MockSignUpCompletedError };
});
jest.mock('../email-verification', () => ({
  requestSignUpCode: jest.fn(),
  confirmSignUpCode: jest.fn(),
}));

const EMAIL = 's25048@gsm.hs.kr';

async function setup(onSignedUpWithoutLogin?: (email: string) => void) {
  return renderHook(() => {
    const form = useEmailSignUpForm({ onSignedUpWithoutLogin });
    const fields = {
      email: useController({ control: form.control, name: 'email' }),
      role: useController({ control: form.control, name: 'role' }),
      name: useController({ control: form.control, name: 'name' }),
      studentNumber: useController({ control: form.control, name: 'studentNumber' }),
      password: useController({ control: form.control, name: 'password' }),
      passwordConfirm: useController({ control: form.control, name: 'passwordConfirm' }),
    };
    const studentNumberError = fields.studentNumber.fieldState.error?.message;
    return { form, fields, studentNumberError };
  });
}

type Rendered = Awaited<ReturnType<typeof setup>>;

async function fill(rendered: Rendered, values: Partial<EmailSignUpInput>) {
  await act(async () => {
    for (const [name, value] of Object.entries(values)) {
      rendered.result.current.fields[name as keyof EmailSignUpInput].field.onChange(value);
    }
  });
}

async function verifyEmail(rendered: Rendered) {
  await fill(rendered, { email: EMAIL });
  await act(() => rendered.result.current.form.sendCode());
  await act(async () => rendered.result.current.form.setCode('042517'));
  await act(() => rendered.result.current.form.confirmCode());
}

const SIGN_UP_TOKEN = 'sign-up-token';
const TEACHER_VALUES: Partial<EmailSignUpInput> = {
  role: 'TEACHER',
  name: '김선생',
  password: 'password1234',
  passwordConfirm: 'password1234',
};

describe('useEmailSignUpForm', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(requestSignUpCode).mockResolvedValue({
      expiresInSeconds: 300,
      resendAvailableInSeconds: 60,
    });
    jest.mocked(confirmSignUpCode).mockResolvedValue({
      signUpToken: SIGN_UP_TOKEN,
      expiresInSeconds: 1800,
    });
    jest.mocked(signUpWithEmail).mockResolvedValue();
  });

  it('sends a code, confirms it, and marks the email verified', async () => {
    const rendered = await setup();

    await verifyEmail(rendered);

    expect(requestSignUpCode).toHaveBeenCalledWith(EMAIL);
    expect(confirmSignUpCode).toHaveBeenCalledWith(EMAIL, '042517');
    expect(rendered.result.current.form.verification).toEqual({
      step: 'verified',
      email: EMAIL,
      signUpToken: SIGN_UP_TOKEN,
      expiresAt: expect.any(Number),
    });
  });

  it('does not send a code for an invalid email', async () => {
    const rendered = await setup();
    await fill(rendered, { email: 'not-an-email' });

    await act(() => rendered.result.current.form.sendCode());

    expect(requestSignUpCode).not.toHaveBeenCalled();
  });

  it('shows the server message when the code is wrong', async () => {
    jest
      .mocked(confirmSignUpCode)
      .mockRejectedValue(new AuthError('인증번호가 올바르지 않습니다.', 400));
    const rendered = await setup();

    await verifyEmail(rendered);

    expect(rendered.result.current.form.verificationError).toBe('인증번호가 올바르지 않습니다.');
    expect(rendered.result.current.form.verification.step).toBe('sent');
  });

  it('resets the verification when the email changes', async () => {
    const rendered = await setup();
    await verifyEmail(rendered);

    await act(async () => rendered.result.current.form.onEmailChange('other@gsm.hs.kr'));

    expect(rendered.result.current.form.verification).toEqual({ step: 'idle' });
  });

  it('signs up a teacher without sending a student number', async () => {
    const rendered = await setup();
    await verifyEmail(rendered);
    await fill(rendered, {
      role: 'TEACHER',
      name: '김선생',
      studentNumber: '1234',
      password: 'password1234',
      passwordConfirm: 'password1234',
    });

    await act(() => rendered.result.current.form.submit());

    expect(signUpWithEmail).toHaveBeenCalledWith({
      email: EMAIL,
      password: 'password1234',
      name: '김선생',
      role: 'TEACHER',
      studentNumber: undefined,
      verificationToken: SIGN_UP_TOKEN,
    });
  });

  it('requires a 4-digit student number for a student', async () => {
    const rendered = await setup();
    await verifyEmail(rendered);
    await fill(rendered, {
      role: 'STUDENT',
      name: '홍길동',
      studentNumber: '12',
      password: 'password1234',
      passwordConfirm: 'password1234',
    });

    await act(() => rendered.result.current.form.submit());

    expect(signUpWithEmail).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(rendered.result.current.studentNumberError).toBe('학번 4자리를 입력해 주세요.'),
    );
  });

  it('asks to verify again when the sign-up token has expired', async () => {
    const rendered = await setup();
    await verifyEmail(rendered);
    await fill(rendered, TEACHER_VALUES);
    const verifiedAt = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(verifiedAt + 1800 * 1000);

    await act(() => rendered.result.current.form.submit());

    expect(signUpWithEmail).not.toHaveBeenCalled();
    expect(rendered.result.current.form.verification).toEqual({ step: 'idle' });
    expect(rendered.result.current.form.verificationError).toBe(
      '이메일 인증 후 시간이 오래 지났어요. 인증번호를 다시 받아 주세요.',
    );
  });

  it('lets the user start the verification over', async () => {
    const rendered = await setup();
    await verifyEmail(rendered);

    await act(async () => rendered.result.current.form.restartVerification());

    expect(rendered.result.current.form.verification).toEqual({ step: 'idle' });
    expect(rendered.result.current.form.code).toBe('');
  });

  it('hands over to login when the account was created but the session was not', async () => {
    jest.mocked(signUpWithEmail).mockRejectedValue(new SignUpCompletedError());
    const onSignedUpWithoutLogin = jest.fn();
    const rendered = await setup(onSignedUpWithoutLogin);
    await verifyEmail(rendered);
    await fill(rendered, TEACHER_VALUES);

    await act(() => rendered.result.current.form.submit());

    expect(onSignedUpWithoutLogin).toHaveBeenCalledWith(EMAIL);
    expect(rendered.result.current.form.submitError).toBeNull();
  });

  it('refuses to sign up before the email is verified', async () => {
    const rendered = await setup();
    await fill(rendered, {
      email: EMAIL,
      role: 'STUDENT',
      name: '홍길동',
      studentNumber: '2101',
      password: 'password1234',
      passwordConfirm: 'password1234',
    });

    await act(() => rendered.result.current.form.submit());

    expect(signUpWithEmail).not.toHaveBeenCalled();
    expect(rendered.result.current.form.submitError).toBe('이메일 인증을 먼저 완료해 주세요.');
  });
});
