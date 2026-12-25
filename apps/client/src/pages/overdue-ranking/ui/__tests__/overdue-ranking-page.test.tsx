import { ApiError } from '@taekbae/api';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { useOverdueRanking, type UseOverdueRankingResult } from '@/entities/parcel';

import { OverdueRankingPage } from '../overdue-ranking-page';

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: jest.fn() };
  return { useRouter: () => router, router };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@/entities/parcel', () => ({
  ...jest.requireActual('@/entities/parcel'),
  useOverdueRanking: jest.fn(),
}));

jest.setTimeout(10_000);

const rankingResult = (overrides: Partial<UseOverdueRankingResult>): UseOverdueRankingResult => ({
  ranks: undefined,
  isPending: false,
  error: null,
  refetch: jest.fn(),
  ...overrides,
});

describe('OverdueRankingPage', () => {
  it('방치 TOP3를 서버 데이터로 보여주고 구역은 표시하지 않는다', async () => {
    jest.mocked(useOverdueRanking).mockReturnValue(
      rankingResult({
        ranks: [
          { rank: 1, ownerName: '박서연', overdueFor: '3일 07:12' },
          { rank: 2, ownerName: '이도윤', overdueFor: '1일 01:00' },
        ],
      }),
    );

    await render(<OverdueRankingPage />);

    expect(screen.getByText('박서연')).toBeOnTheScreen();
    expect(screen.getByText('3일 07:12')).toBeOnTheScreen();
    expect(screen.getByText('이도윤')).toBeOnTheScreen();
    expect(screen.queryByText(/구역/)).toBeNull();
  });

  it('불러오는 중이면 로딩을 보여준다', async () => {
    jest.mocked(useOverdueRanking).mockReturnValue(rankingResult({ isPending: true }));

    await render(<OverdueRankingPage />);

    expect(screen.getByLabelText('방치 택배 순위를 불러오는 중')).toBeOnTheScreen();
  });

  it('방치된 택배가 없으면 빈 상태를 보여준다', async () => {
    jest.mocked(useOverdueRanking).mockReturnValue(rankingResult({ ranks: [] }));

    await render(<OverdueRankingPage />);

    expect(screen.getByText('방치된 택배가 없어요.')).toBeOnTheScreen();
  });

  it('조회에 실패하면 에러 문구를 보여주고 다시 시도할 수 있다', async () => {
    const refetch = jest.fn();
    jest
      .mocked(useOverdueRanking)
      .mockReturnValue(
        rankingResult({ error: new ApiError('네트워크 오류가 발생했습니다.'), refetch }),
      );

    await render(<OverdueRankingPage />);

    expect(screen.getByText('방치 택배 순위를 불러오지 못했어요.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
    expect(refetch).toHaveBeenCalled();
  });
});
