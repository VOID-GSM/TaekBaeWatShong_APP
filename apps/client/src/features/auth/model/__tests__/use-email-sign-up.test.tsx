import { AuthError, confirmEmailVerification, sendEmailVerification } from '@taekbae/api';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { signUpWithEmail } from '../auth';
import { useEmailSignUp } from '../use-email-sign-up';

jest.mock('@taekbae/api', () => ({
  ...jest.requireActual<object>('@taekbae/api'),
  sendEmailVerification: jest.fn(),
  confirmEmailVerification: jest.fn(),
}));

jest.mock('../auth', () => ({ signUpWithEmail: jest.fn() }));

const API = 'https://api.example.test';

beforeEach(() => {
  jest.resetAllMocks();
  process.env.EXPO_PUBLIC_API_URL = API;
  jest
    .mocked(sendEmailVerification)
    .mockResolvedValue({ expiresInSeconds: 300, resendAvailableInSeconds: 60 });
  jest.mocked(confirmEmailVerification).mockResolvedValue();
  jest.mocked(signUpWithEmail).mockResolvedValue();
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_API_URL;
});

async function renderAtCodeStep() {
  const hook = await renderHook(() => useEmailSignUp());
  await act(async () => hook.result.current.form.setValue('email', ' s25048@gsm.hs.kr '));
  await act(async () => hook.result.current.sendCode());
  await waitFor(() => expect(hook.result.current.step).toBe('code'));
  return hook;
}

describe('useEmailSignUp', () => {
  it('does not send a code for an invalid email', async () => {
    const { result } = await renderHook(() => useEmailSignUp());
    await act(async () => result.current.form.setValue('email', 'not-an-email'));

    await act(async () => result.current.sendCode());

    await waitFor(() => expect(result.current.form.getFieldState('email').error).toBeDefined());
    expect(sendEmailVerification).not.toHaveBeenCalled();
    expect(result.current.step).toBe('email');
  });

  it('sends the trimmed email and moves to the code step with the server timers', async () => {
    const { result } = await renderAtCodeStep();

    expect(sendEmailVerification).toHaveBeenCalledWith(API, 's25048@gsm.hs.kr');
    expect(result.current.resendIn).toBe(60);
    expect(result.current.codeExpiresIn).toBe(300);
    expect(result.current.error).toBeNull();
  });

  it('counts down and allows resending after the cooldown', async () => {
    jest.useFakeTimers();
    const { result } = await renderAtCodeStep();

    await act(async () => result.current.sendCode());
    expect(sendEmailVerification).toHaveBeenCalledTimes(1);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(result.current.resendIn).toBe(30);
    expect(result.current.codeExpiresIn).toBe(270);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(result.current.resendIn).toBe(0);

    await act(async () => result.current.sendCode());
    await waitFor(() => expect(sendEmailVerification).toHaveBeenCalledTimes(2));
    expect(sendEmailVerification).toHaveBeenLastCalledWith(API, 's25048@gsm.hs.kr');
    await waitFor(() => expect(result.current.resendIn).toBe(60));
  });

  it('shows the send error and stays on the email step', async () => {
    jest.mocked(sendEmailVerification).mockRejectedValue(new AuthError('HTTP 409', 409));
    const { result } = await renderHook(() => useEmailSignUp());
    await act(async () => result.current.form.setValue('email', 's25048@gsm.hs.kr'));

    await act(async () => result.current.sendCode());

    await waitFor(() =>
      expect(result.current.error).toBe('이미 가입된 이메일이에요. 로그인해 주세요.'),
    );
    expect(result.current.step).toBe('email');
  });

  it('confirms the code with the sent email and moves to the profile step', async () => {
    const { result } = await renderAtCodeStep();
    await act(async () => result.current.form.setValue('code', '123456'));

    await act(async () => result.current.confirmCode());

    await waitFor(() => expect(result.current.step).toBe('profile'));
    expect(confirmEmailVerification).toHaveBeenCalledWith(API, {
      email: 's25048@gsm.hs.kr',
      code: '123456',
    });
  });

  it('shows a wrong-code error', async () => {
    jest.mocked(confirmEmailVerification).mockRejectedValue(new AuthError('HTTP 400', 400));
    const { result } = await renderAtCodeStep();
    await act(async () => result.current.form.setValue('code', '000000'));

    await act(async () => result.current.confirmCode());

    await waitFor(() => expect(result.current.error).toBe('인증번호가 맞지 않거나 만료됐어요.'));
    expect(result.current.step).toBe('code');
  });

  it('goes back to the email step and drops the code on changeEmail', async () => {
    const { result } = await renderAtCodeStep();
    await act(async () => result.current.form.setValue('code', '123456'));

    await act(async () => result.current.changeEmail());

    expect(result.current.step).toBe('email');
    expect(result.current.form.getValues('code')).toBe('');
    expect(result.current.resendIn).toBe(0);
  });

  it('signs up with the verified email and the profile', async () => {
    const { result } = await renderAtCodeStep();
    await act(async () => result.current.form.setValue('code', '123456'));
    await act(async () => result.current.confirmCode());
    await waitFor(() => expect(result.current.step).toBe('profile'));

    await act(async () => {
      result.current.form.setValue('role', 'TEACHER');
      result.current.form.setValue('name', '선생님');
      result.current.form.setValue('password', 'password1');
      result.current.form.setValue('passwordConfirm', 'password1');
    });
    await act(async () => result.current.submit());

    await waitFor(() => expect(signUpWithEmail).toHaveBeenCalledTimes(1));
    expect(signUpWithEmail).toHaveBeenCalledWith({
      email: 's25048@gsm.hs.kr',
      password: 'password1',
      name: '선생님',
      role: 'TEACHER',
      studentNumber: undefined,
    });
  });

  it('shows the sign-up error message', async () => {
    jest.mocked(signUpWithEmail).mockRejectedValue(new AuthError('이미 가입된 이메일이에요.', 409));
    const { result } = await renderAtCodeStep();
    await act(async () => result.current.form.setValue('code', '123456'));
    await act(async () => result.current.confirmCode());
    await waitFor(() => expect(result.current.step).toBe('profile'));
    await act(async () => {
      result.current.form.setValue('name', '홍길동');
      result.current.form.setValue('studentNumber', '2104');
      result.current.form.setValue('password', 'password1');
      result.current.form.setValue('passwordConfirm', 'password1');
    });

    await act(async () => result.current.submit());

    await waitFor(() => expect(result.current.error).toBe('이미 가입된 이메일이에요.'));
  });
});
