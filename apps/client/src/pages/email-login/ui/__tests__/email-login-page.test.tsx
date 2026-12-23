import { fireEvent, render, screen } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';

import { type EmailLoginFormValues, useEmailLogin } from '@/features/auth';

import { EmailLoginPage } from '../email-login-page';

jest.mock('@/features/auth', () => ({ useEmailLogin: jest.fn() }));

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return { useRouter: () => router, router };
});

const { router } = jest.requireMock<{
  router: { back: jest.Mock; replace: jest.Mock; canGoBack: jest.Mock };
}>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const submit = jest.fn();

/** 폼은 실제 react-hook-form 으로 두고, 제출·상태만 바꿔 끼운다. */
function mockHook(state: { isSubmitting?: boolean; error?: string | null } = {}) {
  function useMockEmailLogin() {
    const form = useForm<EmailLoginFormValues>({ defaultValues: { email: '', password: '' } });
    return {
      form,
      submit,
      isSubmitting: state.isSubmitting ?? false,
      error: state.error ?? null,
    };
  }
  jest.mocked(useEmailLogin).mockImplementation(useMockEmailLogin);
}

describe('EmailLoginPage', () => {
  beforeEach(() => {
    submit.mockReset();
    router.back.mockClear();
    router.replace.mockClear();
    router.canGoBack.mockReturnValue(true);
    mockHook();
  });

  it('이메일·비밀번호 입력과 로그인 버튼을 보여 준다', async () => {
    await render(<EmailLoginPage />);

    expect(screen.getByLabelText('이메일')).toBeOnTheScreen();
    expect(screen.getByLabelText('비밀번호')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('로그인 버튼을 누르면 submit 을 부른다', async () => {
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그인' }));

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('실패 문구를 alert 로 보여 준다', async () => {
    mockHook({ error: '이메일 또는 비밀번호가 맞지 않아요.' });
    await render(<EmailLoginPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(/이메일 또는 비밀번호가 맞지 않아요\./);
  });

  it('로그인 중에는 버튼이 비활성이고 뒤로 가지 않는다', async () => {
    mockHook({ isSubmitting: true });
    await render(<EmailLoginPage />);

    const button = screen.getByRole('button', { name: '로그인' });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();

    await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('회원가입 링크를 누르면 이메일 회원가입 화면으로 바꾼다', async () => {
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('link', { name: '아직 계정이 없나요? 회원가입' }));

    expect(router.replace).toHaveBeenCalledWith('/email-sign-up');
  });

  it('뒤로 갈 화면이 없으면 로그인 화면으로 보낸다', async () => {
    router.canGoBack.mockReturnValue(false);
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});
