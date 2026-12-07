import { fireEvent, render, screen } from '@testing-library/react-native';

import { logout, useAuthStore } from '@/features/auth';
import { useRequestWithdrawal } from '@/features/contact-staff';
import { type PushPreference, usePushPreference } from '@/features/push-notification';
import { confirmAsync, openMail } from '@/shared/lib';

import { SettingsPage } from '../settings-page';

jest.mock('@/features/auth', () => ({
  logout: jest.fn(),
  useAuthStore: jest.requireActual('@/features/auth/model/auth-store').useAuthStore,
}));

jest.mock('@/features/contact-staff', () => ({ useRequestWithdrawal: jest.fn() }));

jest.mock('@/features/push-notification', () => ({ usePushPreference: jest.fn() }));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
  openMail: jest.fn(),
  getAppVersion: () => '1.2.3',
}));

jest.mock('expo-router', () => {
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  };
  return { router, useRouter: () => router };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const { router } = jest.requireMock<{
  router: { push: jest.Mock; navigate: jest.Mock; back: jest.Mock };
}>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const pushPreference = (overrides: Partial<PushPreference> = {}): PushPreference => ({
  enabled: true,
  isLoading: false,
  isUpdating: false,
  error: null,
  permissionDenied: false,
  unsupported: false,
  setEnabled: jest.fn(),
  openSystemSettings: jest.fn(),
  ...overrides,
});

const requestWithdrawal = jest.fn<Promise<number>, []>();

describe('SettingsPage (client)', () => {
  beforeEach(() => {
    jest.mocked(logout).mockReset().mockResolvedValue(undefined);
    jest.mocked(confirmAsync).mockReset();
    jest.mocked(openMail).mockReset().mockResolvedValue(true);
    jest.mocked(usePushPreference).mockReturnValue(pushPreference());
    requestWithdrawal.mockReset().mockResolvedValue(7);
    jest.mocked(useRequestWithdrawal).mockReturnValue({
      requestWithdrawal,
      isRequesting: false,
      error: null,
    });
    router.push.mockClear();
    router.navigate.mockClear();
    router.back.mockClear();
    useAuthStore.setState({
      status: 'authenticated',
      user: { id: 1, email: 'student@gsm.hs.kr', name: '김학생', role: 'STUDENT' },
      error: null,
    });
  });

  it('계정 이름·이메일·구분을 보여준다', async () => {
    await render(<SettingsPage />);

    expect(screen.getByText('김학생님')).toBeOnTheScreen();
    expect(screen.getByText('student@gsm.hs.kr')).toBeOnTheScreen();
    expect(screen.getByText('학생')).toBeOnTheScreen();
  });

  it('푸시 알림 스위치를 끄면 설정을 바꾼다', async () => {
    const preference = pushPreference();
    jest.mocked(usePushPreference).mockReturnValue(preference);
    await render(<SettingsPage />);

    const toggle = screen.getByRole('switch', { name: '푸시 알림' });
    expect(toggle).toBeChecked();
    await fireEvent(toggle, 'valueChange', false);

    expect(preference.setEnabled).toHaveBeenCalledWith(false);
  });

  it('푸시를 받을 수 없는 기기면 스위치를 비활성화하고 안내한다', async () => {
    jest.mocked(usePushPreference).mockReturnValue(pushPreference({ unsupported: true }));
    await render(<SettingsPage />);

    expect(screen.getByRole('switch', { name: '푸시 알림' })).toBeDisabled();
    expect(screen.getByText('이 기기에서는 푸시 알림을 받을 수 없어요')).toBeOnTheScreen();
  });

  it('알림 설정을 처음 불러오는 동안 스위치를 비활성화한다', async () => {
    jest.mocked(usePushPreference).mockReturnValue(pushPreference({ isLoading: true }));
    await render(<SettingsPage />);

    expect(screen.getByRole('switch', { name: '푸시 알림' })).toBeDisabled();
  });

  it('OS 알림 권한이 꺼져 있으면 "설정 열기"를 보여주고 누르면 시스템 설정을 연다', async () => {
    const preference = pushPreference({ enabled: false, permissionDenied: true });
    jest.mocked(usePushPreference).mockReturnValue(preference);
    await render(<SettingsPage />);

    expect(screen.getByText('기기 설정에서 알림이 꺼져 있어요')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '설정 열기' }));

    expect(preference.openSystemSettings).toHaveBeenCalledTimes(1);
  });

  it('알림 설정 실패 문구를 보여준다', async () => {
    jest
      .mocked(usePushPreference)
      .mockReturnValue(pushPreference({ error: '알림 설정을 바꾸지 못했어요.' }));
    await render(<SettingsPage />);

    expect(screen.getByRole('alert')).toHaveTextContent('알림 설정을 바꾸지 못했어요.');
  });

  it('"문의하기"를 누르면 문의 메일을 연다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '문의하기' }));

    expect(openMail).toHaveBeenCalledWith({
      to: 'teamvoid0107@gmail.com',
      subject: '[택배왔숑] 문의',
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('메일 앱을 열 수 없으면 주소를 안내한다', async () => {
    jest.mocked(openMail).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '문의하기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '메일 앱을 열 수 없어요. teamvoid0107@gmail.com 으로 보내 주세요.',
    );
  });

  it('약관·라이선스 행을 누르면 각 화면으로 이동한다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('link', { name: '서비스 이용약관' }));
    await fireEvent.press(screen.getByRole('link', { name: '개인정보 처리방침' }));
    await fireEvent.press(screen.getByRole('link', { name: '오픈소스 라이선스' }));

    expect(router.push).toHaveBeenNthCalledWith(1, {
      pathname: '/settings/terms/[documentId]',
      params: { documentId: 'service' },
    });
    expect(router.push).toHaveBeenNthCalledWith(2, {
      pathname: '/settings/terms/[documentId]',
      params: { documentId: 'privacy' },
    });
    expect(router.push).toHaveBeenNthCalledWith(3, '/settings/licenses');
  });

  it('앱 버전을 보여준다', async () => {
    await render(<SettingsPage />);

    expect(screen.getByLabelText('앱 버전, 1.2.3')).toBeOnTheScreen();
  });

  it('로그아웃을 확인하면 로그아웃한다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그아웃' }));

    expect(confirmAsync).toHaveBeenCalledWith(
      expect.objectContaining({ title: '로그아웃할까요?', destructive: true }),
    );
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('로그아웃이 실패하면 스토어의 문구를 보여준다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    jest.mocked(logout).mockImplementation(async () => {
      useAuthStore.setState({ error: '로그아웃하지 못했어요.' });
      throw new Error('로그아웃하지 못했어요.');
    });
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '로그아웃' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('로그아웃하지 못했어요.');
  });

  it('들어올 때 홈에 남아 있던 로그아웃 실패 문구를 지운다', async () => {
    useAuthStore.setState({ error: '이전 실패 문구' });
    await render(<SettingsPage />);

    expect(screen.queryByText('이전 실패 문구')).toBeNull();
  });

  it('회원 탈퇴를 확인하면 탈퇴 요청을 보내고 그 채팅방으로 이동한다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(confirmAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '회원 탈퇴를 요청할까요?',
        message:
          '학생생활안전부 채팅으로 탈퇴 요청을 보내요. 처리되면 개인정보와 이용 기록이 삭제되고 되돌릴 수 없어요.',
        destructive: true,
      }),
    );
    expect(requestWithdrawal).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith({
      pathname: '/chat/[roomId]',
      params: { roomId: '7' },
    });
  });

  it('회원 탈퇴를 취소하면 요청하지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(requestWithdrawal).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('탈퇴 요청이 실패하면 이동하지 않고 문구를 보여준다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(true);
    requestWithdrawal.mockRejectedValue(new Error('실패'));
    jest.mocked(useRequestWithdrawal).mockReturnValue({
      requestWithdrawal,
      isRequesting: false,
      error: '탈퇴 요청을 보내지 못했어요.',
    });
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '회원 탈퇴' }));

    expect(router.navigate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('탈퇴 요청을 보내지 못했어요.');
  });

  it('뒤로 가기를 누르면 이전 화면으로 돌아간다', async () => {
    await render(<SettingsPage />);

    await fireEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
