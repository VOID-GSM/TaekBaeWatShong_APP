import { act, renderHook, waitFor } from '@testing-library/react-native';

import { signUpAdminWithEmail } from '../auth';
import { signUpFormSchema, type SignUpFormValues, useSignUpForm } from '../use-sign-up-form';

jest.mock('../auth', () => ({ signUpAdminWithEmail: jest.fn() }));

const valid: SignUpFormValues = {
  name: '김선생',
  email: 'staff@gsm.hs.kr',
  password: 'password1',
  passwordConfirm: 'password1',
  inviteCode: '',
};

function issuesFor(values: Partial<SignUpFormValues>, field: keyof SignUpFormValues) {
  const result = signUpFormSchema.safeParse({ ...valid, ...values });
  return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === field);
}

describe('signUpFormSchema', () => {
  it('accepts an empty or complete invite code', () => {
    expect(issuesFor({ inviteCode: '' }, 'inviteCode')).toHaveLength(0);
    expect(issuesFor({ inviteCode: 'K7Q2-M9XA' }, 'inviteCode')).toHaveLength(0);
  });

  it('rejects an incomplete invite code or one with excluded characters', () => {
    expect(issuesFor({ inviteCode: 'K7Q2' }, 'inviteCode')[0]?.message).toContain('8자리');
    expect(issuesFor({ inviteCode: 'K7Q2-M9X0' }, 'inviteCode')[0]?.message).toContain('0·O·1·I');
  });

  it('checks the password rules and confirmation', () => {
    const long = 'a'.repeat(73);
    expect(issuesFor({ password: long, passwordConfirm: long }, 'password')).not.toHaveLength(0);
    expect(issuesFor({ passwordConfirm: 'different1' }, 'passwordConfirm')[0]?.message).toBe(
      '비밀번호가 서로 달라요.',
    );
  });

  it('rejects an invalid email and a blank name', () => {
    expect(issuesFor({ email: 'staff@gsm' }, 'email')).not.toHaveLength(0);
    expect(issuesFor({ name: '   ' }, 'name')).not.toHaveLength(0);
  });
});

describe('useSignUpForm', () => {
  beforeEach(() => {
    jest.mocked(signUpAdminWithEmail).mockReset();
  });

  it('submits the values without the confirmation', async () => {
    jest.mocked(signUpAdminWithEmail).mockResolvedValue();
    const { result } = await renderHook(() => useSignUpForm());
    await act(async () => {
      result.current.form.reset({ ...valid, inviteCode: 'K7Q2-M9XA' });
    });

    await act(async () => result.current.submit());

    await waitFor(() => expect(signUpAdminWithEmail).toHaveBeenCalledTimes(1));
    expect(signUpAdminWithEmail).toHaveBeenCalledWith({
      name: '김선생',
      email: 'staff@gsm.hs.kr',
      password: 'password1',
      inviteCode: 'K7Q2-M9XA',
    });
    expect(result.current.error).toBeNull();
  });

  it('does not submit invalid values', async () => {
    const { result } = await renderHook(() => useSignUpForm());

    await act(async () => result.current.submit());

    expect(signUpAdminWithEmail).not.toHaveBeenCalled();
  });

  it('shows the failure message', async () => {
    jest.mocked(signUpAdminWithEmail).mockRejectedValue(new Error('초대 코드를 입력해 주세요.'));
    const { result } = await renderHook(() => useSignUpForm());
    await act(async () => {
      result.current.form.reset(valid);
    });

    await act(async () => result.current.submit());

    await waitFor(() => expect(result.current.error).toBeTruthy());
  });
});
