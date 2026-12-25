import { ApiError, type ProcessChatReportVariables } from '@taekbae/api';
import type { ChatReport } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { confirmAsync } from '@/shared/lib';

import { ChatReportsPage } from '../chat-reports-page';

const mockFetchReports = jest.fn<Promise<ChatReport[]>, []>();
const mockProcess = jest.fn<Promise<ChatReport>, [ProcessChatReportVariables]>();

jest.mock('@taekbae/api', () => {
  const { useMutation, useQueryClient } = jest.requireActual('@tanstack/react-query');
  return {
    ...jest.requireActual('@taekbae/api'),
    chatQueries: {
      reports: () => ({ queryKey: ['chat', 'reports'], queryFn: () => mockFetchReports() }),
    },
    useProcessChatReportMutation: () => {
      const client = useQueryClient();
      return useMutation({
        mutationFn: (variables: ProcessChatReportVariables) => mockProcess(variables),
        onSettled: () => client.invalidateQueries({ queryKey: ['chat', 'reports'] }),
      });
    },
  };
});

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const person = (id: number, name: string, studentNumber: string) => ({
  id,
  name,
  role: 'STUDENT',
  studentNumber,
  withdrawn: false,
  blocked: false,
});

const received: ChatReport = {
  id: 1,
  reason: 'ABUSE',
  reasonDescription: '욕설·비하·괴롭힘',
  detail: '계속 욕설을 보냅니다.',
  status: 'RECEIVED',
  reporter: person(2, '김민준', '2614'),
  message: {
    id: 250,
    roomId: 7,
    sender: person(3, '박서준', '2101'),
    content: '부적절한 메시지',
    hidden: false,
    createdAt: '2020-12-08T09:59:00',
  },
  processedByName: null,
  processedAt: null,
  createdAt: '2020-12-08T10:00:00',
};

const resolved: ChatReport = {
  ...received,
  id: 2,
  reasonDescription: '스팸·광고',
  status: 'RESOLVED',
  message: { ...received.message, id: 251, content: '광고 메시지', hidden: true },
  processedByName: '김택배',
  processedAt: '2020-12-08T11:00:00',
};

async function renderPage() {
  // 기본 gcTime(5분) 타이머가 남으면 테스트가 끝나도 jest 가 종료되지 않는다.
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ChatReportsPage />
    </QueryClientProvider>,
  );
}

const button = (action: string) =>
  screen.getByRole('button', { name: `박서준 · 2101 메시지 신고, ${action}` });

describe('ChatReportsPage', () => {
  beforeEach(() => {
    mockFetchReports.mockReset().mockResolvedValue([resolved, received]);
    mockProcess.mockReset().mockResolvedValue(received);
    jest.mocked(confirmAsync).mockReset().mockResolvedValue(true);
  });

  it('처리 전 신고의 사유·메시지·보낸 사람·신고자·접수 시각을 보여 준다', async () => {
    await renderPage();

    expect(await screen.findByText('욕설·비하·괴롭힘')).toBeOnTheScreen();
    expect(screen.getByText('부적절한 메시지')).toBeOnTheScreen();
    expect(screen.getByText('박서준 · 2101')).toBeOnTheScreen();
    expect(screen.getByText('신고자 김민준 · 2614')).toBeOnTheScreen();
    expect(screen.getByText('접수 2020. 12. 08 10:00')).toBeOnTheScreen();
    expect(screen.getByText('계속 욕설을 보냅니다.')).toBeOnTheScreen();
    expect(screen.getByText('24시간 지남')).toBeOnTheScreen();
    expect(screen.queryByText('광고 메시지')).toBeNull();
  });

  it('처리 완료 보기로 바꾸면 처리한 사람을 보여 주고 처리 버튼은 없다', async () => {
    await renderPage();
    await screen.findByText('부적절한 메시지');

    await fireEvent.press(screen.getByRole('tab', { name: '처리 완료 1' }));

    expect(screen.getByText('광고 메시지')).toBeOnTheScreen();
    expect(screen.getByText('숨김')).toBeOnTheScreen();
    expect(screen.getByText('김택배 · 2020. 12. 08 11:00 처리')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /메시지 신고/ })).toBeNull();
  });

  it.each([
    ['메시지 숨기고 처리 완료', { reportId: 1, status: 'RESOLVED', hideMessage: true }],
    ['처리 완료', { reportId: 1, status: 'RESOLVED', hideMessage: false }],
    ['기각', { reportId: 1, status: 'REJECTED', hideMessage: false }],
  ])('"%s"를 확인하면 그 내용으로 처리하고 목록을 다시 받는다', async (label, variables) => {
    await renderPage();
    await screen.findByText('부적절한 메시지');
    mockFetchReports.mockResolvedValue([resolved]);

    await fireEvent.press(button(label));

    expect(mockProcess).toHaveBeenCalledWith(variables);
    expect(await screen.findByText('처리할 채팅 신고가 없어요.')).toBeOnTheScreen();
  });

  it('확인창에서 취소하면 처리하지 않는다', async () => {
    jest.mocked(confirmAsync).mockResolvedValue(false);
    await renderPage();
    await screen.findByText('부적절한 메시지');

    await fireEvent.press(button('기각'));

    expect(confirmAsync).toHaveBeenCalledTimes(1);
    expect(mockProcess).not.toHaveBeenCalled();
  });

  it('처리에 실패하면 서버 문구를 보여 주고 다시 처리할 수 있다', async () => {
    mockProcess.mockRejectedValue(new ApiError('해당 채팅 신고를 찾을 수 없습니다.'));
    await renderPage();
    await screen.findByText('부적절한 메시지');

    await fireEvent.press(button('처리 완료'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '신고를 처리하지 못했어요. 해당 채팅 신고를 찾을 수 없습니다.',
    );
    expect(button('처리 완료')).toBeEnabled();
  });

  it('이미 숨긴 메시지면 숨기기 버튼을 보여 주지 않는다', async () => {
    mockFetchReports.mockResolvedValue([
      { ...received, message: { ...received.message, hidden: true } },
    ]);
    await renderPage();
    await screen.findByText('부적절한 메시지');

    expect(screen.queryByRole('button', { name: /숨기고/ })).toBeNull();
    expect(button('처리 완료')).toBeOnTheScreen();
  });

  it('불러오지 못하면 에러를 보여 주고, 다시 시도하면 목록을 보여 준다', async () => {
    mockFetchReports.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    await renderPage();

    expect(await screen.findByText('네트워크 오류가 발생했습니다.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '채팅 신고 다시 시도' }));

    expect(await screen.findByText('부적절한 메시지')).toBeOnTheScreen();
  });
});
