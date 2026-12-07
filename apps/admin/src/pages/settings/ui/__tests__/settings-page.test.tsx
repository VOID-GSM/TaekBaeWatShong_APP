import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { confirmAsync, openMail } from '@/shared/lib';

import { SettingsPage } from '../settings-page';

jest.mock('@/features/auth', () => ({
  logoutAdmin: jest.fn(),
  useAdminAuthStore: jest.requireActual('@/features/auth/model/auth-store').useAdminAuthStore,
}));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
  openMail: jest.fn(),
  getAppVersion: () => '1.2.3',
}));

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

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
    jest.mocked(openMail).mockReset().mockResolvedValue(true);
    jest.mocked(Clipboard.setStringAsync).mockClear();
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

  it('"문의하기"를 누르면 문의 메일을 연다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '문의하기' }));

    expect(openMail).toHaveBeenCalledWith({
      to: 'teamvoid0107@gmail.com',
      subject: '[택배왔숑] 문의',
    });
  });

  it('메일 앱을 열 수 없으면 주소를 안내하고 복사할 수 있다', async () => {
    jest.mocked(openMail).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '문의하기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '메일 앱을 열 수 없어요. teamvoid0107@gmail.com 으로 보내 주세요.',
    );
    await fireEvent.press(screen.getByRole('button', { name: '문의 이메일 주소 복사' }));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('teamvoid0107@gmail.com');
    expect(
      await screen.findByRole('button', { name: '문의 이메일 주소를 복사했어요' }),
    ).toBeOnTheScreen();
  });

  it('약관·라이선스 행을 누르면 각 화면으로 이동하고 앱 버전을 보여준다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '서비스 이용약관' }));
    await fireEvent.press(screen.getByRole('link', { name: '개인정보 처리방침' }));
    await fireEvent.press(screen.getByRole('link', { name: '오픈소스 라이선스' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/settings/terms/[documentId]',
      params: { documentId: 'service' },
    });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/settings/terms/[documentId]',
      params: { documentId: 'privacy' },
    });
    expect(router.push).toHaveBeenCalledWith('/settings/licenses');
    expect(screen.getByLabelText('앱 버전, 1.2.3')).toBeOnTheScreen();
  });

  it('회원 탈퇴를 확인하면 이름·이메일을 넣은 탈퇴 요청 메일을 연다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(confirmAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: '탈퇴 요청 메일을 보낼까요?', destructive: true }),
    );
    expect(openMail).toHaveBeenCalledWith({
      to: 'teamvoid0107@gmail.com',
      subject: '[택배왔숑] 관리자 계정 탈퇴 요청',
      body: expect.stringContaining('이메일: admin@example.com'),
    });
    expect(jest.mocked(openMail).mock.calls[0]![0].body).toContain('이름: 관리자');
  });

  it('탈퇴 요청 메일을 열 수 없으면 주소를 한 번만 안내한다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    jest.mocked(openMail).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '메일 앱을 열 수 없어요. teamvoid0107@gmail.com 으로 보내 주세요.',
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('회원 탈퇴를 취소하면 메일을 열지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(openMail).not.toHaveBeenCalled();
  });
});
