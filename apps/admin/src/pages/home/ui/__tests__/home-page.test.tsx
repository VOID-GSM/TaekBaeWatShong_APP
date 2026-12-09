import { ApiError } from '@taekbae/api';
import type {
  AdminParcelListParams,
  NotificationListResponse,
  Parcel,
  ParcelZoneAssignRequest,
  ParcelZoneAssignResponse,
  ParcelZoneGroup,
} from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useAdminAuthStore } from '@/features/auth';

import { DRIVER_HOME_NOTICE } from '../driver-home';
import { HomePage } from '../home-page';

const mockFetchParcelsByZone = jest.fn<Promise<ParcelZoneGroup[]>, []>();
const mockFetchAllParcels = jest.fn<Promise<Parcel[]>, [AdminParcelListParams]>();
const mockFetchNotifications = jest.fn<Promise<NotificationListResponse>, []>();
const mockAssignParcelZone = jest.fn<
  Promise<ParcelZoneAssignResponse>,
  [ParcelZoneAssignRequest]
>();

// 요청 함수만 바꾸고, 쿼리 키·무효화 흐름은 실제와 같게 둔다.
jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual('@taekbae/api');
  const { useMutation, useQueryClient } = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    parcelQueries: {
      ...actual.parcelQueries,
      adminZones: () => ({
        queryKey: ['parcel', 'admin-zones'],
        queryFn: () => mockFetchParcelsByZone(),
      }),
      adminList: (params: AdminParcelListParams = {}) => ({
        queryKey: ['parcel', 'admin-list', params],
        queryFn: () => mockFetchAllParcels(params),
      }),
    },
    notificationQueries: {
      list: () => ({
        ...actual.notificationQueries.list(),
        queryFn: () => mockFetchNotifications(),
      }),
    },
    useAssignParcelZoneMutation: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: (request: ParcelZoneAssignRequest) => mockAssignParcelZone(request),
        onSettled: () => {
          void queryClient.invalidateQueries({ queryKey: ['parcel'] });
        },
      });
    },
  };
});

jest.mock('expo-router', () => {
  const router = { push: jest.fn() };
  return { useRouter: () => router, router };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const { router } = jest.requireMock<{ router: { push: jest.Mock } }>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(30_000);

// 방치 판정이 기기 시각에 달려 있어, 도착 시각을 지금 기준으로 만든다 (타이머를 가짜로 바꾸면 react-query·RN 이 멈춘다).
const HOUR_MS = 60 * 60 * 1000;
function hoursAgo(hours: number): string {
  const date = new Date(Date.now() - hours * HOUR_MS);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const zoneGroups = (
  unassigned: ParcelZoneGroup['parcels'] = [unassignedParcel],
): ParcelZoneGroup[] => [
  {
    zone: 'A',
    count: 2,
    parcels: [
      {
        id: 11,
        invoiceNumber: '604122378890',
        alias: '겨울 패딩',
        ownerName: '김민준',
        // 28시간 전 → 방치
        arrivedAt: hoursAgo(28),
        unclaimedDays: 1,
      },
      {
        id: 12,
        invoiceNumber: '338811025567',
        alias: '무선 이어폰',
        ownerName: '이서연',
        arrivedAt: hoursAgo(12),
        unclaimedDays: 0,
      },
    ],
  },
  { zone: 'B', count: 0, parcels: [] },
  { zone: 'C', count: 0, parcels: [] },
  { zone: 'D', count: 0, parcels: [] },
  { zone: 'E', count: 0, parcels: [] },
  { zone: 'F', count: 0, parcels: [] },
  { zone: null, count: unassigned.length, parcels: unassigned },
];

const unassignedParcel: ParcelZoneGroup['parcels'][number] = {
  id: 21,
  invoiceNumber: '772099450031',
  alias: '교재 세트',
  ownerName: '박지훈',
  arrivedAt: hoursAgo(2),
  unclaimedDays: 0,
};

const pendingParcel: Parcel = {
  id: 31,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '111122223333',
  alias: '운동화',
  ownerName: '김서윤',
  status: 'PENDING',
};

const claimedParcel: Parcel = {
  ...pendingParcel,
  id: 41,
  invoiceNumber: '556733881102',
  ownerName: '정하윤',
  status: 'CLAIMED',
  claimedAt: hoursAgo(0),
};

// gc 타이머가 테스트 뒤에 남아 jest 가 바로 끝나지 않는 것을 막는다 — gcTime 을 끄고 매 테스트 뒤 비운다.
const clients: QueryClient[] = [];
const queryClient = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.push(client);
  return client;
};
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

async function renderPage(client: QueryClient = queryClient()) {
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  );
}

// 테스트 환경의 RefreshControl 은 props 를 그리지 않아, FlatList 에 넘긴 refreshControl 로 확인한다.
function refreshControl() {
  return screen.getByTestId('admin-home-list').props.refreshControl.props as {
    refreshing: boolean;
    onRefresh: () => void;
  };
}

describe('관리자 HomePage', () => {
  beforeEach(() => {
    mockFetchParcelsByZone.mockReset().mockResolvedValue(zoneGroups());
    mockFetchAllParcels
      .mockReset()
      .mockImplementation(async ({ status }) =>
        status === 'CLAIMED' ? [claimedParcel] : [pendingParcel],
      );
    mockFetchNotifications
      .mockReset()
      .mockResolvedValue({ unreadCount: 0, notifications: [], nextCursor: null });
    mockAssignParcelZone.mockReset();
    router.push.mockClear();
    useAdminAuthStore.setState({
      user: { id: 1, email: 'admin@example.com', name: '관리자', role: 'ADMIN' },
      error: null,
    });
  });

  it('요약 카드와 도착한 택배 목록을 최근 도착순으로 보여준다', async () => {
    await renderPage();

    expect(await screen.findByLabelText('도착 3개')).toBeOnTheScreen();
    expect(await screen.findByLabelText('미도착 1개')).toBeOnTheScreen();
    expect(screen.getByLabelText('방치 경고 1개')).toBeOnTheScreen();
    expect(screen.getByText('관리자님')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '도착' })).toBeSelected();

    const invoices = screen.getAllByText(/^\d{4} \d{4} \d{4}$/).map((node) => node.props.children);
    expect(invoices).toEqual(['7720 9945 0031', '3388 1102 5567', '6041 2237 8890']);
    expect(screen.getAllByText('A구역')).toHaveLength(2);
    expect(screen.getByText(/^1일 04:0\d$/)).toBeOnTheScreen();
    expect(screen.getByText(/^12:00:\d\d$/)).toBeOnTheScreen();
  });

  it('미도착 탭은 도착 예정 택배를 보여준다', async () => {
    await renderPage();
    await fireEvent.press(screen.getByRole('tab', { name: '미도착' }));

    expect(await screen.findByText('1111 2222 3333')).toBeOnTheScreen();
    expect(screen.getByText('김서윤')).toBeOnTheScreen();
    expect(screen.queryByText('6041 2237 8890')).toBeNull();
  });

  it('가져감 탭을 열 때 목록을 요청하고 안내와 삭제까지 남은 날을 보여준다', async () => {
    await renderPage();
    await screen.findByLabelText('미도착 1개');
    expect(mockFetchAllParcels).not.toHaveBeenCalledWith({ status: 'CLAIMED' });

    await fireEvent.press(screen.getByRole('tab', { name: '가져감' }));

    expect(screen.getByText('가져간 택배는 3일 동안만 목록에 표시돼요')).toBeOnTheScreen();
    expect(await screen.findByText('5567 3388 1102')).toBeOnTheScreen();
    expect(screen.getByText(/^정하윤 · .+ 회수$/)).toBeOnTheScreen();
    expect(screen.getByText('D-3 삭제')).toBeOnTheScreen();
  });

  it('"약도, 방치자 보기"를 누르면 구역·방치자 화면으로 이동한다', async () => {
    await renderPage();
    await fireEvent.press(screen.getByRole('link', { name: '약도, 방치자 보기' }));

    expect(router.push).toHaveBeenCalledWith('/zone');
  });

  it('알림 버튼을 누르면 알림 화면으로 이동하고, 안 읽은 알림이 있으면 점을 보여준다', async () => {
    mockFetchNotifications.mockResolvedValue({
      unreadCount: 2,
      notifications: [],
      nextCursor: null,
    });
    await renderPage();

    const bell = await screen.findByRole('button', { name: '알림, 안 읽은 알림 있음' });
    expect(screen.getByTestId('bell-dot')).toBeOnTheScreen();
    await fireEvent.press(bell);

    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  it('설정 버튼을 누르면 설정 화면으로 이동하고, 홈에는 로그아웃 링크가 없다', async () => {
    await renderPage();
    await screen.findByLabelText('도착 3개');

    expect(screen.queryByText('로그아웃')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '설정' }));

    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  it('자동 로그아웃 실패 문구가 있으면 홈에서 알린다', async () => {
    useAdminAuthStore.setState({
      error: '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    });
    await renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '로그아웃 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    );
  });

  it('안 읽은 알림이 없으면 점이 없다', async () => {
    await renderPage();
    await screen.findByLabelText('도착 3개');

    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
    expect(screen.queryByTestId('bell-dot')).toBeNull();
  });

  it('구역을 배정하면 목록을 다시 받기 전에도 배정한 구역을 보여 또 배정하지 못하게 한다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 21,
      invoiceNumber: '772099450031',
      zone: 'C',
      status: 'ARRIVED',
    });
    await renderPage();
    await fireEvent.press(
      await screen.findByRole('button', { name: '박지훈 772099450031 구역 배정' }),
    );

    // 무효화 뒤 재조회가 끝나지 않은 상태
    mockFetchParcelsByZone.mockImplementation(() => new Promise(() => {}));
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));

    expect(await screen.findByText('C구역')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /구역 배정$/ })).toBeNull();
    expect(mockAssignParcelZone).toHaveBeenCalledTimes(1);
  });

  it('도착 목록을 불러오지 못하면 그 자리에 에러를 보여주고, 다시 시도하면 목록을 보여준다', async () => {
    mockFetchParcelsByZone.mockReset();
    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchParcelsByZone.mockResolvedValueOnce(zoneGroups());
    await renderPage();

    expect(await screen.findByText('도착한 택배 정보를 불러오지 못했어요.')).toBeOnTheScreen();
    expect(screen.getByText('네트워크 오류가 발생했습니다.')).toBeOnTheScreen();
    expect(screen.getByLabelText('도착, 값 없음')).toBeOnTheScreen();
    expect(await screen.findByLabelText('미도착 1개')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '도착한 택배 다시 시도' }));

    expect(await screen.findByLabelText('도착 3개')).toBeOnTheScreen();
    expect(screen.queryByText('도착한 택배 정보를 불러오지 못했어요.')).toBeNull();
  });

  it('다른 탭의 숫자를 불러오지 못하면 한 줄로 알린다', async () => {
    mockFetchAllParcels
      .mockReset()
      .mockRejectedValue(new ApiError('네트워크 오류가 발생했습니다.'));
    await renderPage();

    expect(await screen.findByText(/최신 현황을 일부 불러오지 못했어요/)).toBeOnTheScreen();
    expect(screen.getByLabelText('미도착, 값 없음')).toBeOnTheScreen();
  });

  it('이미 받은 목록이 있는데 새로고침이 실패하면 이전 값을 유지하고 실패를 알린다', async () => {
    await renderPage();
    await screen.findByLabelText('도착 3개');

    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    await act(async () => {
      refreshControl().onRefresh();
    });

    expect(await screen.findByText(/최신 현황을 일부 불러오지 못했어요/)).toBeOnTheScreen();
    expect(screen.getByLabelText('도착 3개')).toBeOnTheScreen();
  });

  it('당겨서 새로고침할 때만 스피너를 보여 주고, 백그라운드 재조회에는 보여 주지 않는다', async () => {
    let resolveFetch: (groups: ParcelZoneGroup[]) => void = () => {};
    const deferred = () =>
      new Promise<ParcelZoneGroup[]>((resolve) => {
        resolveFetch = resolve;
      });
    const client = queryClient();
    await renderPage(client);
    await screen.findByLabelText('도착 3개');

    mockFetchParcelsByZone.mockImplementationOnce(deferred);
    await act(async () => {
      void client.invalidateQueries({ queryKey: ['parcel', 'admin-zones'] });
    });
    expect(refreshControl().refreshing).toBe(false);
    await act(async () => resolveFetch(zoneGroups()));

    mockFetchParcelsByZone.mockImplementationOnce(deferred);
    await act(async () => {
      refreshControl().onRefresh();
    });
    expect(refreshControl().refreshing).toBe(true);
    await act(async () => resolveFetch(zoneGroups([])));

    expect(await screen.findByLabelText('도착 2개')).toBeOnTheScreen();
    expect(refreshControl().refreshing).toBe(false);
  });

  it('보관 중인 택배가 없으면 빈 안내를 보여준다', async () => {
    mockFetchParcelsByZone.mockResolvedValue([]);
    await renderPage();

    expect(await screen.findByText('보관 중인 택배가 없어요.')).toBeOnTheScreen();
    expect(screen.getByLabelText('도착 0개')).toBeOnTheScreen();
  });

  it('택배기사 계정은 택배 현황 대신 QR 안내만 보여 주고 택배 조회를 보내지 않는다', async () => {
    useAdminAuthStore.setState({
      user: {
        id: 2,
        email: 'driver@example.com',
        name: '김기사',
        role: 'ADMIN',
        adminType: 'DRIVER',
      },
    });
    await renderPage();

    expect(await screen.findByText(DRIVER_HOME_NOTICE)).toBeOnTheScreen();
    expect(screen.getByText('김기사님')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '설정' })).toBeOnTheScreen();
    expect(screen.queryByText('약도, 방치자 보기')).toBeNull();
    expect(screen.queryByTestId('admin-home-list')).toBeNull();
    expect(mockFetchParcelsByZone).not.toHaveBeenCalled();
    expect(mockFetchAllParcels).not.toHaveBeenCalled();
  });
});
