import { AuthError } from '@taekbae/api';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { loginWithEmail } from '../auth';
import { useEmailLogin } from '../use-email-login';

jest.mock('../auth', () => ({ loginWithEmail: jest.fn() }));

beforeEach(() => {
  jest.mocked(loginWithEmail).mockReset();
});

describe('useEmailLogin', () => {
  it('logs in with the trimmed email', async () => {
    jest.mocked(loginWithEmail).mockResolvedValue();
    const { result } = await renderHook(() => useEmailLogin());
    await act(async () => {
      result.current.form.reset({ email: ' s25048@gsm.hs.kr ', password: 'password1' });
    });

    await act(async () => result.current.submit());

    await waitFor(() =>
      expect(loginWithEmail).toHaveBeenCalledWith({
        email: 's25048@gsm.hs.kr',
        password: 'password1',
      }),
    );
  });

  it('shows the failure message from loginWithEmail', async () => {
    jest
      .mocked(loginWithEmail)
      .mockRejectedValue(new AuthError('이메일 또는 비밀번호가 맞지 않아요.', 401));
    const { result } = await renderHook(() => useEmailLogin());
    await act(async () => {
      result.current.form.reset({ email: 's25048@gsm.hs.kr', password: 'wrong' });
    });

    await act(async () => result.current.submit());

    await waitFor(() =>
      expect(result.current.error).toContain('이메일 또는 비밀번호가 맞지 않아요'),
    );
    expect(result.current.isSubmitting).toBe(false);
  });

  it('does not log in with an invalid email', async () => {
    const { result } = await renderHook(() => useEmailLogin());
    await act(async () => {
      result.current.form.reset({ email: 'nope', password: 'password1' });
    });

    await act(async () => result.current.submit());

    expect(loginWithEmail).not.toHaveBeenCalled();
  });
});
