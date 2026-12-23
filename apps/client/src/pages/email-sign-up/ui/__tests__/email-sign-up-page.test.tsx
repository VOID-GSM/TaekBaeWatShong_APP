import { fireEvent, render, screen } from '@testing-library/react-native';
import { useForm } from 'react-hook-form';

import { type EmailSignUpFormValues, type EmailSignUpStep, useEmailSignUp } from '@/features/auth';

import { EmailSignUpPage } from '../email-sign-up-page';

jest.mock('@/features/auth', () => ({ useEmailSignUp: jest.fn() }));

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return { useRouter: () => router, router };
});

const { router } = jest.requireMock<{
  router: { back: jest.Mock; replace: jest.Mock; canGoBack: jest.Mock };
}>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const actions = {
  sendCode: jest.fn(),
  confirmCode: jest.fn(),
  submit: jest.fn(),
  changeEmail: jest.fn(),
};

interface MockState {
  step?: EmailSignUpStep;
  values?: Partial<EmailSignUpFormValues>;
  isSending?: boolean;
  isConfirming?: boolean;
  isSubmitting?: boolean;
  resendIn?: number;
  codeExpiresIn?: number;
  error?: string | null;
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

/** 폼은 실제 react-hook-form 으로 두고, 단계·상태·동작만 바꿔 끼운다. */
function mockHook(state: MockState = {}) {
  function useMockEmailSignUp() {
    const form = useForm<EmailSignUpFormValues>({
      defaultValues: { ...DEFAULT_VALUES, ...state.values },
    });
    return {
      step: state.step ?? 'email',
      form,
      ...actions,
      isSending: state.isSending ?? false,
      resendIn: state.resendIn ?? 0,
      codeExpiresIn: state.codeExpiresIn ?? 300,
      isConfirming: state.isConfirming ?? false,
      isSubmitting: state.isSubmitting ?? false,
      error: state.error ?? null,
    };
  }
  jest.mocked(useEmailSignUp).mockImplementation(useMockEmailSignUp);
}

describe('EmailSignUpPage', () => {
  beforeEach(() => {
    Object.values(actions).forEach((fn) => fn.mockReset());
    router.back.mockClear();
    router.replace.mockClear();
    router.canGoBack.mockReturnValue(true);
    mockHook();
  });

  describe('email 단계', () => {
    it('이메일 입력과 인증번호 받기 버튼만 보여 준다', async () => {
      await render(<EmailSignUpPage />);

      expect(screen.getByText('1 / 3')).toBeOnTheScreen();
      expect(screen.getByLabelText('이메일')).toBeOnTheScreen();
      expect(screen.queryByLabelText('인증번호')).toBeNull();
      expect(screen.queryByLabelText('이름')).toBeNull();
    });

    it('인증번호 받기를 누르면 sendCode 를 부른다', async () => {
      await render(<EmailSignUpPage />);

      await fireEvent.press(screen.getByRole('button', { name: '인증번호 받기' }));

      expect(actions.sendCode).toHaveBeenCalledTimes(1);
    });

    it('발송 실패 문구를 alert 로 보여 준다', async () => {
      mockHook({ error: '이미 가입된 이메일이에요. 로그인해 주세요.' });
      await render(<EmailSignUpPage />);

      expect(screen.getByRole('alert')).toHaveTextContent(/이미 가입된 이메일이에요\./);
    });
  });

  describe('code 단계', () => {
    it('보낸 이메일과 남은 시간을 m:ss 로 보여 준다', async () => {
      mockHook({ step: 'code', values: { email: 'me@example.com' }, codeExpiresIn: 245 });
      await render(<EmailSignUpPage />);

      expect(screen.getByText('2 / 3')).toBeOnTheScreen();
      expect(screen.getByText('me@example.com')).toBeOnTheScreen();
      expect(screen.getByText('남은 시간 4:05')).toBeOnTheScreen();
      expect(screen.queryByLabelText('이메일')).toBeNull();
    });

    it('재발송 대기 중에는 남은 초를 보여 주고 비활성이다', async () => {
      mockHook({ step: 'code', resendIn: 42 });
      await render(<EmailSignUpPage />);

      const resend = screen.getByRole('button', { name: '인증번호 다시 받기 (42초)' });
      expect(resend).toBeDisabled();
      await fireEvent.press(resend);
      expect(actions.sendCode).not.toHaveBeenCalled();
    });

    it('재발송이 가능하면 sendCode 를 다시 부른다', async () => {
      mockHook({ step: 'code', resendIn: 0 });
      await render(<EmailSignUpPage />);

      await fireEvent.press(screen.getByRole('button', { name: '인증번호 다시 받기' }));

      expect(actions.sendCode).toHaveBeenCalledTimes(1);
    });

    it('확인을 누르면 confirmCode, 이메일 바꾸기를 누르면 changeEmail 을 부른다', async () => {
      mockHook({ step: 'code' });
      await render(<EmailSignUpPage />);

      await fireEvent.press(screen.getByRole('button', { name: '확인' }));
      await fireEvent.press(screen.getByRole('button', { name: '이메일 바꾸기' }));

      expect(actions.confirmCode).toHaveBeenCalledTimes(1);
      expect(actions.changeEmail).toHaveBeenCalledTimes(1);
    });

    it('인증번호가 만료되면 안내하고 확인을 막는다', async () => {
      mockHook({ step: 'code', codeExpiresIn: 0 });
      await render(<EmailSignUpPage />);

      expect(screen.getByText('인증번호가 만료됐어요. 다시 받아 주세요.')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: '확인' })).toBeDisabled();
    });
  });

  describe('profile 단계', () => {
    it('학생이면 학번 입력을 보여 준다', async () => {
      mockHook({ step: 'profile', values: { role: 'STUDENT' } });
      await render(<EmailSignUpPage />);

      expect(screen.getByText('3 / 3')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: '학생' })).toBeChecked();
      expect(screen.getByLabelText('학번')).toBeOnTheScreen();
      expect(screen.getByLabelText('이름')).toBeOnTheScreen();
      expect(screen.getByLabelText('비밀번호')).toBeOnTheScreen();
      expect(screen.getByLabelText('비밀번호 확인')).toBeOnTheScreen();
    });

    it('선생님을 고르면 학번 입력을 숨긴다', async () => {
      mockHook({ step: 'profile', values: { role: 'STUDENT' } });
      await render(<EmailSignUpPage />);

      await fireEvent.press(screen.getByRole('radio', { name: '선생님' }));

      expect(screen.getByRole('radio', { name: '선생님' })).toBeChecked();
      expect(screen.queryByLabelText('학번')).toBeNull();
    });

    it('가입이 인증 만료로 실패하면 이메일 다시 인증하기로 email 단계로 돌린다', async () => {
      mockHook({ step: 'profile', error: '이메일 인증 후 30분이 지났어요. 다시 인증해 주세요.' });
      await render(<EmailSignUpPage />);

      expect(screen.getByRole('alert')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: '이메일 다시 인증하기' }));

      expect(actions.changeEmail).toHaveBeenCalledTimes(1);
      expect(actions.submit).not.toHaveBeenCalled();
    });

    it('가입 중에는 이메일 다시 인증하기를 막는다', async () => {
      mockHook({ step: 'profile', isSubmitting: true });
      await render(<EmailSignUpPage />);

      const reverify = screen.getByRole('button', { name: '이메일 다시 인증하기' });
      expect(reverify).toBeDisabled();
      await fireEvent.press(reverify);
      expect(actions.changeEmail).not.toHaveBeenCalled();
    });

    it('가입하기를 누르면 submit 을 부른다', async () => {
      mockHook({ step: 'profile' });
      await render(<EmailSignUpPage />);

      await fireEvent.press(screen.getByRole('button', { name: '가입하기' }));

      expect(actions.submit).toHaveBeenCalledTimes(1);
    });

    it('가입 중에는 버튼이 비활성이고 뒤로 가지 않는다', async () => {
      mockHook({ step: 'profile', isSubmitting: true });
      await render(<EmailSignUpPage />);

      expect(screen.getByRole('button', { name: '가입하기' })).toBeBusy();
      await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
      expect(router.back).not.toHaveBeenCalled();
    });
  });

  it('뒤로가기를 누르면 이전 화면으로 돌아간다', async () => {
    await render(<EmailSignUpPage />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
