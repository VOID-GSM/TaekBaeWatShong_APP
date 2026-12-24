import { fireEvent, render, screen } from '@testing-library/react-native';

import { loginAdmin, useAdminAuthStore } from '@/features/auth';

import { InviteCodeLoginPage } from '../invite-code-login-page';

// Apple 버튼은 서버 준비가 끝난 환경에서만 보인다. 기본은 켠 상태로 검사한다.
jest.mock('@/features/auth/model/apple-login', () => ({
  isAppleLoginEnabled: jest.fn(() => true),
}));

// 로그인 요청만 막고, 화면이 쓰는 훅·버튼·스토어는 실제 구현을 쓴다.
jest.mock('@/features/auth/model/auth', () => ({
  ...jest.requireActual('@/features/auth/model/auth'),
  loginAdmin: jest.fn(),
}));

jest.mock('expo-router', () => {
  const router = {
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  const navigation = { setOptions: jest.fn() };
  return { router, navigation, useRouter: () => router, useNavigation: () => navigation };
});

const { router, navigation } = jest.requireMock<{
  router: { back: jest.Mock; push: jest.Mock; replace: jest.Mock; canGoBack: jest.Mock };
  navigation: { setOptions: jest.Mock };
}>('expo-router');

const DATAGSM_LABEL = 'DataGSM으로 계속하기';
const GOOGLE_LABEL = 'Google로 계속하기';
const APPLE_LABEL = 'Apple로 계속하기';

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

function codeInput() {
  return screen.getByLabelText('초대 코드');
}

describe('InviteCodeLoginPage', () => {
  beforeEach(() => {
    jest.mocked(loginAdmin).mockReset();
    router.back.mockClear();
    router.replace.mockClear();
    router.canGoBack.mockReturnValue(true);
    navigation.setOptions.mockClear();
    useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  it('코드가 8자가 되기 전에는 두 버튼이 비활성이다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'k7q2m9x');

    expect(screen.getByRole('button', { name: DATAGSM_LABEL })).toBeDisabled();
    expect(screen.getByRole('button', { name: GOOGLE_LABEL })).toBeDisabled();
  });

  it('서버가 쓰지 않는 0·O·1·I 가 있으면 바로 안내하고 버튼을 켜지 않는다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'K7Q2M9XO');

    expect(screen.getByText(/0·O·1·I/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: DATAGSM_LABEL })).toBeDisabled();
    expect(screen.getByRole('button', { name: GOOGLE_LABEL })).toBeDisabled();
  });

  it('입력을 대문자로 바꾸고 4자 뒤에 하이픈을 넣는다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'k7q2m');
    expect(codeInput()).toHaveDisplayValue('K7Q2-M');

    // 공유 메시지를 통째로 붙여넣어도 코드만 남는다.
    await fireEvent.changeText(codeInput(), '택배왔숑 관리자 초대 코드예요: k7q2-m9xa');
    expect(codeInput()).toHaveDisplayValue('K7Q2-M9XA');
  });

  it('하이픈만 지우면 하이픈 앞 글자를 함께 지운다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'K7Q2M');
    expect(codeInput()).toHaveDisplayValue('K7Q2-M');

    // 'K7Q2-M' 에서 커서를 하이픈 뒤(5)에 두고 지운 입력
    await fireEvent(codeInput(), 'selectionChange', {
      nativeEvent: { selection: { start: 5, end: 5 } },
    });
    await fireEvent.changeText(codeInput(), 'K7Q2M');
    expect(codeInput()).toHaveDisplayValue('K7QM');

    // 끝 글자를 지우는 보통의 삭제는 그대로
    await fireEvent.changeText(codeInput(), 'K7Q');
    expect(codeInput()).toHaveDisplayValue('K7Q');
  });

  it('전체 선택 후 하이픈 없는 코드를 붙여넣으면 코드를 바꾸지 않는다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'K7Q2M9XA');
    expect(codeInput()).toHaveDisplayValue('K7Q2-M9XA');

    await fireEvent(codeInput(), 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 9 } },
    });
    await fireEvent.changeText(codeInput(), 'K7Q2M9XA');
    expect(codeInput()).toHaveDisplayValue('K7Q2-M9XA');
  });

  it.each([
    [DATAGSM_LABEL, 'datagsm'],
    [GOOGLE_LABEL, 'google'],
    [APPLE_LABEL, 'apple'],
  ] as const)(
    '8자를 넣고 %s 를 누르면 코드와 함께 %s 로그인을 시작한다',
    async (label, provider) => {
      jest.mocked(loginAdmin).mockResolvedValue(true);
      await render(<InviteCodeLoginPage />);

      await fireEvent.changeText(codeInput(), 'k7q2-m9xa');
      await fireEvent.press(screen.getByRole('button', { name: label }));

      expect(loginAdmin).toHaveBeenCalledTimes(1);
      expect(loginAdmin).toHaveBeenCalledWith(provider, { inviteCode: 'K7Q2M9XA' });
    },
  );

  it('등록이 실패하면 스토어의 문구를 보여준다', async () => {
    jest.mocked(loginAdmin).mockImplementation(async () => {
      useAdminAuthStore.setState({ error: '사용할 수 없는 초대 코드예요.' });
      throw new Error('사용할 수 없는 초대 코드예요.');
    });
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'K7Q2M9XA');
    await fireEvent.press(screen.getByRole('button', { name: GOOGLE_LABEL }));

    expect(await screen.findByRole('alert')).toHaveTextContent('사용할 수 없는 초대 코드예요.');
  });

  it('로그인 화면에서 넘어온 문구는 지우고, 화면을 떠날 때도 지운다', async () => {
    useAdminAuthStore.setState({ error: '관리자로 등록되지 않은 계정이에요.' });
    const { unmount } = await render(<InviteCodeLoginPage />);

    expect(screen.queryByRole('alert')).toBeNull();

    useAdminAuthStore.setState({ error: '사용할 수 없는 초대 코드예요.' });
    await unmount();
    expect(useAdminAuthStore.getState().error).toBeNull();
  });

  it('로그인 중에는 누른 버튼만 로딩되고, 입력·뒤로가기·스와이프를 막는다', async () => {
    jest.mocked(loginAdmin).mockImplementation(async () => {
      useAdminAuthStore.setState({ status: 'loading' });
      return new Promise<boolean>(() => {});
    });
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'K7Q2M9XA');
    await fireEvent.press(screen.getByRole('button', { name: DATAGSM_LABEL }));

    expect(screen.getByRole('button', { name: DATAGSM_LABEL })).toBeBusy();
    expect(screen.getByRole('button', { name: GOOGLE_LABEL })).not.toBeBusy();
    expect(screen.getByRole('button', { name: GOOGLE_LABEL })).toBeDisabled();
    expect(codeInput()).not.toBeEnabled();
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('뒤로가기를 누르면 로그인 화면으로 돌아간다', async () => {
    await render(<InviteCodeLoginPage />);
    expect(navigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.back).toHaveBeenCalledTimes(1);

    router.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.replace).toHaveBeenCalledWith('/login');
  });

  it('"이메일로 등록하기"를 누르면 입력한 코드를 넘겨 이메일 등록 화면으로 간다', async () => {
    await render(<InviteCodeLoginPage />);

    await fireEvent.changeText(codeInput(), 'k7q2-m9xa');
    await fireEvent.press(screen.getByRole('link', { name: '이메일로 등록하기' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/email-signup',
      params: { inviteCode: 'K7Q2M9XA' },
    });
  });
});
