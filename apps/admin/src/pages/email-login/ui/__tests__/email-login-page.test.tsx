import { fireEvent, render, screen } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';

import { type AdminEmailLoginFormValues, useAdminEmailLogin } from '@/features/auth';

import { EmailLoginPage } from '../email-login-page';

jest.mock('@/features/auth', () => ({ useAdminEmailLogin: jest.fn() }));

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
  function useMockAdminEmailLogin() {
    const form = useForm<AdminEmailLoginFormValues>({ defaultValues: { email: '', password: '' } });
    return {
      form,
      submit,
      isSubmitting: state.isSubmitting ?? false,
      error: state.error ?? null,
    };
  }
  jest.mocked(useAdminEmailLogin).mockImplementation(useMockAdminEmailLogin);
}

describe('EmailLoginPage (admin)', () => {
  beforeEach(() => {
    submit.mockReset();
    router.back.mockClear();
    router.replace.mockClear();
    router.canGoBack.mockReturnValue(true);
    mockHook();
  });

  it('로그인 버튼을 누르면 submit 을 부른다', async () => {
    await render(<EmailLoginPage />);

    expect(screen.getByLabelText('이메일')).toBeOnTheScreen();
    expect(screen.getByLabelText('비밀번호')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '로그인' }));

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('실패 문구를 alert 로 보여 준다', async () => {
    mockHook({ error: '관리자 계정이 아니에요. 초대 코드로 먼저 가입해 주세요.' });
    await render(<EmailLoginPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(/관리자 계정이 아니에요\./);
  });

  it('로그인 중에는 버튼이 비활성이다', async () => {
    mockHook({ isSubmitting: true });
    await render(<EmailLoginPage />);

    const button = screen.getByRole('button', { name: '로그인' });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
    expect(screen.getByRole('link', { name: '이메일로 관리자 가입' })).toBeDisabled();
  });

  it('"이메일로 관리자 가입"을 누르면 가입 화면으로 바꾼다', async () => {
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('link', { name: '이메일로 관리자 가입' }));

    expect(router.replace).toHaveBeenCalledWith('/signup');
  });

  it('뒤로 갈 화면이 없으면 로그인 화면으로 보낸다', async () => {
    router.canGoBack.mockReturnValue(false);
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));

    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});
