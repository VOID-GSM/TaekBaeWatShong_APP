import { ApiError } from '@taekbae/api';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { useUnreadNotificationCount } from '@/entities/notification';
import { type Parcel, useMyParcels, type UseMyParcelsResult } from '@/entities/parcel';
import { useAuthStore } from '@/features/auth';

import { HomePage } from '../home-page';

jest.mock('@/entities/parcel', () => ({
  ...jest.requireActual('@/entities/parcel'),
  useMyParcels: jest.fn(),
}));

jest.mock('@/entities/notification', () => ({
  ...jest.requireActual('@/entities/notification'),
  useUnreadNotificationCount: jest.fn(() => 0),
}));

// 알림 택배가 목록에 없을 때 다시 받는 요청만 본다.
const mockRefetchQueries = jest.fn(() => Promise.resolve());
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => ({ refetchQueries: mockRefetchQueries }),
}));

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() };
  const params: { parcelId?: string } = {};
  return { useRouter: () => router, useLocalSearchParams: () => params, router, params };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const { router, params } = jest.requireMock<{
  router: { push: jest.Mock; navigate: jest.Mock; setParams: jest.Mock };
  params: { parcelId?: string };
}>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const PARCELS: Parcel[] = [
  {
    id: 1,
    name: '겨울 패딩',
    carrier: 'CJ대한통운',
    trackingNumber: '604122378890',
    status: 'overdue',
    createdAt: new Date(2026, 6, 4, 10),
    arrivedAt: '07.06 16:40',
    timeLabel: '1일 03:24',
  },
  {
    id: 2,
    name: '무선 이어폰',
    carrier: '한진택배',
    trackingNumber: '338811025567',
    status: 'arrived',
    createdAt: new Date(2026, 6, 5, 9),
    arrivedAt: '07.07 07:30',
    timeLabel: '0일 02:11',
  },
];

const parcelsResult = (overrides: Partial<UseMyParcelsResult> = {}): UseMyParcelsResult => ({
  parcels: PARCELS,
  summary: { total: 2, arrived: 2, overdue: 1 },
  isPending: false,
  isRefetching: false,
  error: null,
  refetch: jest.fn(),
  ...overrides,
});

describe('HomePage', () => {
  beforeEach(() => {
    router.push.mockClear();
    router.navigate.mockClear();
    useAuthStore.setState({ error: null });
    jest.mocked(useMyParcels).mockReturnValue(parcelsResult());
    jest.mocked(useUnreadNotificationCount).mockReturnValue(0);
    mockRefetchQueries.mockClear();
    router.setParams.mockClear();
    delete params.parcelId;
  });

  it('알림으로 들어온 택배가 목록에 있으면 다시 받지 않고 경로 파라미터를 지운다', async () => {
    params.parcelId = '2';
    await render(<HomePage />);

    expect(router.setParams).toHaveBeenCalledWith({ parcelId: undefined });
    expect(screen.getByText('무선 이어폰')).toBeOnTheScreen();
    expect(screen.queryByText('알림의 택배를 찾을 수 없어요.')).toBeNull();
    expect(mockRefetchQueries).not.toHaveBeenCalled();
  });

  it('알림으로 들어온 택배가 목록에 없으면 한 번 다시 받고, 그래도 없으면 안내를 보여 준다', async () => {
    params.parcelId = '99';
    await render(<HomePage />);

    expect(await screen.findByText('알림의 택배를 찾을 수 없어요.')).toBeOnTheScreen();
    expect(mockRefetchQueries).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: '안내 닫기' }));
    expect(screen.queryByText('알림의 택배를 찾을 수 없어요.')).toBeNull();
  });

  it('서버에서 받은 내 택배와 요약을 보여준다', async () => {
    await render(<HomePage />);

    expect(screen.getByText('무선 이어폰')).toBeOnTheScreen();
    expect(screen.getByText('겨울 패딩')).toBeOnTheScreen();
    expect(screen.getByText('2개')).toBeOnTheScreen();
    expect(screen.getByLabelText('방치 1개')).toBeOnTheScreen();
  });

  it('불러오는 중에는 로딩을 보여준다', async () => {
    jest
      .mocked(useMyParcels)
      .mockReturnValue(parcelsResult({ parcels: undefined, summary: undefined, isPending: true }));
    await render(<HomePage />);

    expect(screen.getByLabelText('내 택배를 불러오는 중')).toBeOnTheScreen();
  });

  it('불러오지 못하면 에러와 다시 시도를 보여준다', async () => {
    const refetch = jest.fn();
    jest.mocked(useMyParcels).mockReturnValue(
      parcelsResult({
        parcels: undefined,
        summary: undefined,
        error: new ApiError('네트워크 오류가 발생했습니다.'),
        refetch,
      }),
    );
    await render(<HomePage />);

    expect(screen.getByRole('alert')).toHaveTextContent('내 택배를 불러오지 못했어요.');
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('택배가 없으면 빈 목록 문구를 보여준다', async () => {
    jest
      .mocked(useMyParcels)
      .mockReturnValue(
        parcelsResult({ parcels: [], summary: { total: 0, arrived: 0, overdue: 0 } }),
      );
    await render(<HomePage />);

    expect(screen.getByText('아직 등록된 택배가 없어요.')).toBeOnTheScreen();
  });

  it('택배 카드의 회수하기를 누르면 회수 탭으로 이동한다', async () => {
    await render(<HomePage />);

    await fireEvent.press(screen.getAllByRole('button', { name: '회수하기' })[0]!);

    expect(router.navigate).toHaveBeenCalledWith('/pickup');
  });

  it('택배 카드의 분실 신고를 누르면 그 택배의 분실 신고 화면으로 이동한다', async () => {
    await render(<HomePage />);

    // 최신순 첫 카드는 도착(무선 이어폰, 338811025567)이다.
    await fireEvent.press(screen.getAllByRole('button', { name: '분실 신고' })[0]!);

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/report/[invoiceNumber]',
      params: { invoiceNumber: '338811025567' },
    });
  });

  it('요약 카드 아래 "방치 택배 순위 보기"를 누르면 방치 택배 순위 화면으로 이동한다', async () => {
    await render(<HomePage />);

    await fireEvent.press(screen.getByRole('link', { name: '방치 택배 순위 보기' }));

    expect(router.push).toHaveBeenCalledWith('/overdue-ranking');
  });

  it('알림 버튼을 누르면 알림 화면으로 이동한다', async () => {
    await render(<HomePage />);

    await fireEvent.press(screen.getByRole('button', { name: '알림' }));

    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  it('안 읽은 알림이 없으면 알림 버튼에 점을 보여주지 않는다', async () => {
    await render(<HomePage />);

    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
    expect(screen.queryByTestId('icon-button-dot')).toBeNull();
  });

  it('안 읽은 알림이 있으면 알림 버튼에 점을 보여주고 라벨로도 알린다', async () => {
    jest.mocked(useUnreadNotificationCount).mockReturnValue(3);
    await render(<HomePage />);

    expect(screen.getByRole('button', { name: '알림, 안 읽은 알림 있음' })).toBeOnTheScreen();
    expect(screen.getByTestId('icon-button-dot')).toBeOnTheScreen();
  });

  it('설정 버튼을 누르면 설정 화면으로 이동한다', async () => {
    await render(<HomePage />);

    await fireEvent.press(screen.getByRole('button', { name: '설정' }));

    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  it('로그아웃 링크는 없다 (설정 화면으로 옮김)', async () => {
    await render(<HomePage />);

    expect(screen.queryByRole('button', { name: '로그아웃' })).toBeNull();
  });

  it('자동 로그아웃이 실패하면 스토어의 문구를 홈에 보여준다', async () => {
    useAuthStore.setState({
      error: '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
    await render(<HomePage />);

    expect(screen.getByRole('alert')).toHaveTextContent('로그아웃 중 문제가 발생했습니다', {
      exact: false,
    });
  });

  it('"부탁받은 택배 보기"를 누르면 부탁받은 택배 화면으로 이동한다', async () => {
    await render(<HomePage />);

    await fireEvent.press(screen.getByRole('link', { name: '부탁받은 택배 보기' }));

    expect(router.push).toHaveBeenCalledWith('/delegated-parcels');
  });

  it('택배 카드에서 대리 수령인 화면으로 이동하고, 수령한 택배에는 링크가 없다', async () => {
    jest.mocked(useMyParcels).mockReturnValue(
      parcelsResult({
        parcels: [
          { ...PARCELS[0]!, delegateName: '김철수' },
          PARCELS[1]!,
          { ...PARCELS[1]!, id: 3, name: '교재', status: 'claimed', delegateName: '김철수' },
        ],
      }),
    );
    await render(<HomePage />);

    expect(screen.getByRole('link', { name: '무선 이어폰, 대리 수령인 지정' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: /^교재/ })).toBeNull();
    await fireEvent.press(screen.getByRole('link', { name: '겨울 패딩, 대리 수령인 김철수' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/delegate/[invoiceNumber]',
      params: { invoiceNumber: '604122378890' },
    });
  });
});
