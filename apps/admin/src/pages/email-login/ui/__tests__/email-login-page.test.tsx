import { AuthError } from '@taekbae/api';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { loginAdminWithEmail } from '@/features/auth';

import { EmailLoginPage } from '../email-login-page';

// 로그인 요청만 막고, 화면이 쓰는 폼·훅은 실제 구현을 쓴다.
jest.mock('@/features/auth/model/auth', () => ({
  ...jest.requireActual('@/features/auth/model/auth'),
  loginAdminWithEmail: jest.fn(),
}));

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };
  const navigation = { setOptions: jest.fn() };
  return { useRouter: () => router, useNavigation: () => navigation, router, navigation };
});

const { router, navigation } = jest.requireMock<{
  router: { push: jest.Mock; back: jest.Mock; canGoBack: jest.Mock };
  navigation: { setOptions: jest.Mock };
}>('expo-router');

jest.setTimeout(10_000);

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('이메일'), email);
  await fireEvent.changeText(screen.getByLabelText('비밀번호'), password);
  await fireEvent.press(screen.getByRole('button', { name: '로그인' }));
}

describe('EmailLoginPage', () => {
  beforeEach(() => {
    jest.mocked(loginAdminWithEmail).mockReset();
    router.push.mockClear();
    router.back.mockClear();
    router.canGoBack.mockReturnValue(true);
    navigation.setOptions.mockClear();
  });

  it('이메일·비밀번호로 로그인한다', async () => {
    jest.mocked(loginAdminWithEmail).mockResolvedValue();
    await render(<EmailLoginPage />);

    await fillAndSubmit(' staff@gsm.hs.kr ', 'password1234');

    expect(loginAdminWithEmail).toHaveBeenCalledWith('staff@gsm.hs.kr', 'password1234');
  });

  it('형식이 틀리면 요청하지 않고 칸 아래에 안내한다', async () => {
    await render(<EmailLoginPage />);

    await fillAndSubmit('not-an-email', '');

    expect(loginAdminWithEmail).not.toHaveBeenCalled();
    expect(await screen.findByText('올바른 이메일 형식이 아니에요.')).toBeOnTheScreen();
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeOnTheScreen();
  });

  it('관리자가 아니면 이메일 등록을 안내한다', async () => {
    jest
      .mocked(loginAdminWithEmail)
      .mockRejectedValue(new AuthError('관리자 계정이 아닙니다.', 403));
    await render(<EmailLoginPage />);

    await fillAndSubmit('staff@gsm.hs.kr', 'password1234');

    expect(
      await screen.findByText(
        "관리자로 등록되지 않은 계정이에요. 처음이라면 '초대 코드로 이메일 등록하기'를 눌러 주세요.",
      ),
    ).toBeOnTheScreen();
  });

  it('로그인 중에는 화면을 벗어나지 못한다', async () => {
    jest.mocked(loginAdminWithEmail).mockReturnValue(new Promise(() => {}));
    await render(<EmailLoginPage />);

    await fillAndSubmit('staff@gsm.hs.kr', 'password1234');
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));

    expect(navigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
    expect(router.back).not.toHaveBeenCalled();
  });

  it('초대 코드 이메일 등록 화면으로 간다', async () => {
    await render(<EmailLoginPage />);

    await fireEvent.press(screen.getByRole('link', { name: '초대 코드로 이메일 등록하기' }));

    expect(router.push).toHaveBeenCalledWith('/email-signup');
  });
});
