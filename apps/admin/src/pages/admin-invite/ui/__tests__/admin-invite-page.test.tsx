import { ApiError } from '@taekbae/api';
import type { AdminInviteCode, AdminInviteCodeIssueRequest } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AdminInvitePage } from '../admin-invite-page';

const mockIssue = jest.fn<Promise<AdminInviteCode>, [AdminInviteCodeIssueRequest]>();

// 요청 함수만 바꾸고 mutation 흐름은 실제와 같게 둔다.
jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual('@taekbae/api');
  const { useMutation } = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    useIssueAdminInviteCodeMutation: () =>
      useMutation({ mutationFn: (request: AdminInviteCodeIssueRequest) => mockIssue(request) }),
  };
});

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return { router, useRouter: () => router };
});

const { router } = jest.requireMock<{ router: { back: jest.Mock } }>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(30_000);

const clients: QueryClient[] = [];
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

async function renderPage() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <AdminInvitePage />
    </QueryClientProvider>,
  );
}

describe('AdminInvitePage', () => {
  beforeEach(() => {
    mockIssue.mockReset();
    router.back.mockClear();
  });

  it('정한 관리자 유형·인원으로 초대 코드를 발급하고 결과를 보여준다', async () => {
    mockIssue.mockResolvedValue({
      code: 'K7Q2-M9XA',
      expiresAt: '2026-11-27T12:00:00',
      maxUses: 2,
      adminType: 'DRIVER',
    });
    await renderPage();

    expect(screen.getByRole('header', { name: '관리자 초대' })).toBeOnTheScreen();
    // 관리자 유형은 기본값이 없어 고르기 전에는 발급할 수 없다.
    expect(screen.getByRole('button', { name: '초대 코드 만들기' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: '택배기사' }));
    await fireEvent.press(screen.getByRole('button', { name: '인원 늘리기' }));
    await fireEvent.press(screen.getByRole('button', { name: '초대 코드 만들기' }));

    expect(await screen.findByText('K7Q2-M9XA')).toBeOnTheScreen();
    expect(mockIssue).toHaveBeenCalledWith({ adminType: 'DRIVER', maxUses: 2 });
    expect(screen.getByText('택배기사 · 11월 27일 오후 12:00까지 · 최대 2명')).toBeOnTheScreen();
  });

  it('서버가 거절하면 서버 문구를 보여준다', async () => {
    mockIssue.mockRejectedValue(
      new ApiError(
        '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.',
        403,
        undefined,
        '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.',
      ),
    );
    await renderPage();

    await fireEvent.press(screen.getByRole('radio', { name: '학생생활안전부' }));
    await fireEvent.press(screen.getByRole('button', { name: '초대 코드 만들기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.',
    );
  });

  it('뒤로가기를 누르면 설정 화면으로 돌아간다', async () => {
    await renderPage();

    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
