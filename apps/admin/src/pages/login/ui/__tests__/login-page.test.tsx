import { fireEvent, render, screen } from '@testing-library/react-native';

import { loginAdmin, useAdminAuthStore } from '@/features/auth';
import { isAppleLoginEnabled } from '@/features/auth/model/apple-login';

import { LoginPage } from '../login-page';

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
  const router = { push: jest.fn() };
  return { useRouter: () => router, router };
});

const { router } = jest.requireMock<{ router: { push: jest.Mock } }>('expo-router');

const DATAGSM_LABEL = 'DataGSM으로 계속하기';
const GOOGLE_LABEL = 'Google로 계속하기';
const APPLE_LABEL = 'Apple로 계속하기';
const INVITE_LINK_LABEL = '초대 코드로 처음 등록하기';

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

describe('LoginPage', () => {
  beforeEach(() => {
    jest.mocked(loginAdmin).mockReset();
    router.push.mockClear();
    useAdminAuthStore.setState({ status: 'unauthenticated', user: null, error: null });
  });

  it.each([
    [DATAGSM_LABEL, 'datagsm'],
    [GOOGLE_LABEL, 'google'],
    [APPLE_LABEL, 'apple'],
  ] as const)('%s 버튼을 누르면 %s 로그인을 시작한다', async (label, provider) => {
    jest.mocked(loginAdmin).mockResolvedValue(true);
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: label }));

    expect(loginAdmin).toHaveBeenCalledTimes(1);
    // 로그인 화면은 초대 코드 없이 로그인한다.
    expect(loginAdmin).toHaveBeenCalledWith(provider, undefined);
  });

  it('Apple 로그인이 꺼진 환경에서는 Apple 버튼을 보여 주지 않는다', async () => {
    jest.mocked(isAppleLoginEnabled).mockReturnValueOnce(false);
    await render(<LoginPage />);

    expect(screen.queryByRole('button', { name: APPLE_LABEL })).toBeNull();
    expect(screen.getByRole('button', { name: GOOGLE_LABEL })).toBeOnTheScreen();
  });

  it('로그인이 실패하면 에러 문구를 보여준다', async () => {
    jest.mocked(loginAdmin).mockImplementation(async () => {
      useAdminAuthStore.setState({ error: '로그인에 실패했습니다.' });
      throw new Error('로그인에 실패했습니다.');
    });
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: DATAGSM_LABEL }));

    expect(await screen.findByRole('alert')).toHaveTextContent('로그인에 실패했습니다.');
  });

  it('로그인을 취소하면 에러 문구를 띄우지 않는다', async () => {
    jest.mocked(loginAdmin).mockResolvedValue(false);
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: GOOGLE_LABEL }));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('로그인 중에는 누른 버튼만 로딩되고 두 버튼 모두 비활성화된다', async () => {
    jest.mocked(loginAdmin).mockImplementation(async () => {
      useAdminAuthStore.setState({ status: 'loading' });
      return new Promise<boolean>(() => {});
    });
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: GOOGLE_LABEL }));

    const google = screen.getByRole('button', { name: GOOGLE_LABEL });
    const dataGsm = screen.getByRole('button', { name: DATAGSM_LABEL });
    expect(google).toBeBusy();
    expect(dataGsm).not.toBeBusy();
    expect(google).toBeDisabled();
    expect(dataGsm).toBeDisabled();

    await fireEvent.press(dataGsm);
    expect(loginAdmin).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: INVITE_LINK_LABEL })).toBeDisabled();
  });

  it('"초대 코드로 처음 등록하기"를 누르면 초대 코드 화면으로 이동한다', async () => {
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('link', { name: INVITE_LINK_LABEL }));

    expect(router.push).toHaveBeenCalledWith('/invite-code-login');
  });

  it('"이메일로 로그인"을 누르면 이메일 로그인 화면으로 이동한다', async () => {
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('button', { name: '이메일로 로그인' }));

    expect(router.push).toHaveBeenCalledWith('/email-login');
  });

  it('"이메일로 관리자 가입"을 누르면 가입 화면으로 이동한다', async () => {
    await render(<LoginPage />);

    await fireEvent.press(screen.getByRole('link', { name: '이메일로 관리자 가입' }));

    expect(router.push).toHaveBeenCalledWith('/signup');
  });
});
