import { fireEvent, render, screen } from '@testing-library/react-native';

import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { confirmAsync } from '@/shared/lib';

import { SettingsPage } from '../settings-page';

jest.mock('@/features/auth', () => ({
  logoutAdmin: jest.fn(),
  useAdminAuthStore: jest.requireActual('@/features/auth/model/auth-store').useAdminAuthStore,
}));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
}));

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return { router, useRouter: () => router };
});

const { router } = jest.requireMock<{ router: { push: jest.Mock; back: jest.Mock } }>(
  'expo-router',
);

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

describe('SettingsPage', () => {
  beforeEach(() => {
    jest.mocked(logoutAdmin).mockReset().mockResolvedValue(undefined);
    jest.mocked(confirmAsync).mockReset();
    router.push.mockClear();
    router.back.mockClear();
    useAdminAuthStore.setState({
      status: 'authenticated',
      user: { id: 1, email: 'admin@example.com', name: '관리자', role: 'ADMIN' },
      error: null,
    });
  });

  it('계정 이름과 이메일을 보여준다', async () => {
    await render(<SettingsPage />);

    expect(screen.getByText('관리자님')).toBeOnTheScreen();
    expect(screen.getByText('admin@example.com')).toBeOnTheScreen();
  });

  it('"관리자 초대"를 누르면 초대 코드 발급 화면으로 이동한다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '관리자 초대' }));

    expect(router.push).toHaveBeenCalledWith('/admin-invite');
  });

  it('로그아웃을 확인하면 로그아웃한다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그아웃' }));

    expect(confirmAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: '로그아웃할까요?', destructive: true }),
    );
    expect(logoutAdmin).toHaveBeenCalledTimes(1);
  });

  it('로그아웃을 취소하면 로그아웃하지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그아웃' }));

    expect(confirmAsync).toHaveBeenCalledTimes(1);
    expect(logoutAdmin).not.toHaveBeenCalled();
  });

  it('로그아웃이 실패하면 스토어의 문구를 보여준다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    jest.mocked(logoutAdmin).mockImplementation(async () => {
      useAdminAuthStore.setState({ error: '로그아웃하지 못했어요.' });
      throw new Error('로그아웃하지 못했어요.');
    });
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그아웃' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('로그아웃하지 못했어요.');
    expect(screen.getByRole('button', { name: '로그아웃' })).toBeEnabled();
  });

  it('뒤로가기를 누르면 이전 화면으로 돌아간다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
