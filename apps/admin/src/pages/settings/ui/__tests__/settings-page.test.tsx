import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { logoutAdmin, useAdminAuthStore, useWithdrawAccount } from '@/features/auth';
import { confirmAsync, openLink, openMail } from '@/shared/lib';

import { SettingsPage } from '../settings-page';

jest.mock('@/features/auth', () => ({
  logoutAdmin: jest.fn(),
  useWithdrawAccount: jest.fn(),
  useAdminAuthStore: jest.requireActual('@/features/auth/model/auth-store').useAdminAuthStore,
  useCanIssueAdminInviteCode: jest.requireActual('@/features/auth/model/auth-store')
    .useCanIssueAdminInviteCode,
}));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
  openLink: jest.fn(),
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

const withdraw = jest.fn<Promise<boolean>, []>();

describe('SettingsPage', () => {
  beforeEach(() => {
    jest.mocked(logoutAdmin).mockReset().mockResolvedValue(undefined);
    jest.mocked(confirmAsync).mockReset();
    jest.mocked(openLink).mockReset().mockResolvedValue(true);
    jest.mocked(openMail).mockReset().mockResolvedValue(true);
    jest.mocked(Clipboard.setStringAsync).mockClear();
    withdraw.mockReset().mockResolvedValue(true);
    jest.mocked(useWithdrawAccount).mockReturnValue({
      withdraw,
      isWithdrawing: false,
      error: null,
    });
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

  it('초대 코드를 발급할 수 없는 계정에게는 "관리자 초대" 메뉴를 숨긴다', async () => {
    useAdminAuthStore.setState({
      user: {
        id: 2,
        email: 'staff@example.com',
        name: '선생님',
        role: 'ADMIN',
        adminType: 'STAFF',
        canIssueAdminInviteCode: false,
      },
    });
    await render(<SettingsPage />);

    expect(screen.queryByRole('link', { name: '관리자 초대' })).toBeNull();
    expect(screen.getByText('학생생활안전부')).toBeOnTheScreen();
  });

  it('VOID 팀 계정은 역할을 "VOID 팀"으로 보여 준다', async () => {
    useAdminAuthStore.setState({
      user: {
        id: 1,
        email: 'teamvoid@example.com',
        name: 'VOID',
        role: 'ADMIN',
        adminType: 'STAFF',
        voidTeam: true,
        canIssueAdminInviteCode: true,
      },
    });
    await render(<SettingsPage />);

    expect(screen.getByText('VOID 팀')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: '관리자 초대' })).toBeOnTheScreen();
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
    await fireEvent.press(screen.getByRole('link', { name: '개인정보 수집·이용 동의' }));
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

  it('회원 탈퇴를 확인하면 계정 탈퇴를 요청한다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(confirmAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '정말 탈퇴할까요?',
        message:
          "계정이 삭제되고 되돌릴 수 없어요. 처리한 택배·채팅 기록은 '탈퇴한 사용자'로 남아요.",
        confirmLabel: '탈퇴',
        destructive: true,
      }),
    );
    expect(withdraw).toHaveBeenCalledTimes(1);
    // 메일로 받던 탈퇴 요청은 없어졌다.
    expect(openMail).not.toHaveBeenCalled();
  });

  it('회원 탈퇴를 취소하면 요청하지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(withdraw).not.toHaveBeenCalled();
  });

  it('탈퇴가 실패하면 서버 문구를 보여준다', async () => {
    const message = '마지막 관리자는 탈퇴할 수 없습니다. 다른 관리자를 먼저 등록해주세요.';
    jest.mocked(useWithdrawAccount).mockReturnValue({
      withdraw,
      isWithdrawing: false,
      error: message,
    });
    await render(<SettingsPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
  });

  it('탈퇴 중에는 회원 탈퇴 행을 busy 로 표시한다', async () => {
    jest.mocked(useWithdrawAccount).mockReturnValue({
      withdraw,
      isWithdrawing: true,
      error: null,
    });
    await render(<SettingsPage />);

    expect(screen.getByRole('button', { name: '회원 탈퇴' })).toBeBusy();
  });

  it('"개인정보 처리방침"을 누르면 처리방침 웹 페이지를 연다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '개인정보 처리방침' }));

    expect(openLink).toHaveBeenCalledWith(
      'https://void-gsm.github.io/TaekBaeWatShong_APP/privacy/',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('처리방침을 열 수 없으면 주소를 안내한다', async () => {
    jest.mocked(openLink).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '개인정보 처리방침' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '개인정보 처리방침을 열 수 없어요. https://void-gsm.github.io/TaekBaeWatShong_APP/privacy/ 로 접속해 주세요.',
    );
  });
});
