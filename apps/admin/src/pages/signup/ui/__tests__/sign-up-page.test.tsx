import { fireEvent, render, screen } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';

import { type SignUpFormValues, useSignUpForm } from '@/features/auth';

import { SignUpPage } from '../sign-up-page';

// 초대 코드 형식(formatInviteCodeInput)은 실제 구현을 쓰고, 가입 폼 훅만 바꿔 끼운다.
jest.mock('@/features/auth', () => ({
  ...jest.requireActual('@/features/auth'),
  useSignUpForm: jest.fn(),
}));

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
  function useMockSignUpForm() {
    const form = useForm<SignUpFormValues>({
      defaultValues: { email: '', password: '', passwordConfirm: '', name: '', inviteCode: '' },
    });
    return {
      form,
      submit,
      isSubmitting: state.isSubmitting ?? false,
      error: state.error ?? null,
    };
  }
  jest.mocked(useSignUpForm).mockImplementation(useMockSignUpForm);
}

describe('SignUpPage', () => {
  beforeEach(() => {
    submit.mockReset();
    router.back.mockClear();
    router.replace.mockClear();
    router.canGoBack.mockReturnValue(true);
    mockHook();
  });

  it('이름·이메일·비밀번호·초대 코드 입력을 보여 주고 Google 연결 목업은 없다', async () => {
    await render(<SignUpPage />);

    expect(screen.getByLabelText('이름')).toBeOnTheScreen();
    expect(screen.getByLabelText('이메일')).toBeOnTheScreen();
    expect(screen.getByLabelText('비밀번호')).toBeOnTheScreen();
    expect(screen.getByLabelText('비밀번호 확인')).toBeOnTheScreen();
    expect(screen.getByLabelText('초대 코드 (선택)')).toBeOnTheScreen();
    expect(screen.getByText('처음 등록할 때 필요해요.')).toBeOnTheScreen();
    expect(screen.queryByText('Google 계정 연결됨')).toBeNull();
  });

  it('초대 코드를 대문자·하이픈 형식으로 바꿔 보여 준다', async () => {
    await render(<SignUpPage />);

    await fireEvent.changeText(screen.getByLabelText('초대 코드 (선택)'), 'k7q2m9xa');

    expect(screen.getByLabelText('초대 코드 (선택)')).toHaveDisplayValue('K7Q2-M9XA');
  });

  it('가입하기를 누르면 submit 을 부른다', async () => {
    await render(<SignUpPage />);

    await fireEvent.press(screen.getByRole('button', { name: '가입하기' }));

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('실패 문구를 alert 로 보여 준다', async () => {
    mockHook({ error: '이미 가입된 이메일이에요. 기존 비밀번호를 입력해 주세요.' });
    await render(<SignUpPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(/이미 가입된 이메일이에요\./);
  });

  it('가입 중에는 버튼이 비활성이고 뒤로 가지 않는다', async () => {
    mockHook({ isSubmitting: true });
    await render(<SignUpPage />);

    expect(screen.getByRole('button', { name: '가입하기' })).toBeBusy();
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('뒤로가기를 누르면 이전 화면으로 돌아가고, 없으면 로그인 화면으로 보낸다', async () => {
    await render(<SignUpPage />);
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.back).toHaveBeenCalledTimes(1);

    router.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.replace).toHaveBeenCalledWith('/login');
  });
});
