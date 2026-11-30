import { ApiError } from '@taekbae/api';
import type {
  AdminParcelListParams,
  AdminReport,
  Parcel,
  ParcelZoneAssignRequest,
  ParcelZoneAssignResponse,
  ParcelZoneGroup,
} from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { useAdminAuthStore } from '@/features/auth';

import { HomePage } from '../home-page';

const mockFetchParcelsByZone = jest.fn<Promise<ParcelZoneGroup[]>, []>();
const mockFetchAllParcels = jest.fn<Promise<Parcel[]>, [AdminParcelListParams]>();
const mockFetchAllReports = jest.fn<Promise<AdminReport[]>, []>();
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
    reportQueries: {
      ...actual.reportQueries,
      adminList: () => ({
        queryKey: ['report', 'admin-list'],
        queryFn: () => mockFetchAllReports(),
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

jest.mock('@/features/auth', () => ({
  ...jest.requireActual('@/features/auth'),
  logoutAdmin: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/shared/lib', () => ({
  ...jest.requireActual('@/shared/lib'),
  confirmAsync: jest.fn(() => Promise.resolve(true)),
}));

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
jest.setTimeout(10_000);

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
  status: 'PENDING',
};

const openReport: AdminReport = {
  id: 1,
  reporterName: '김민준',
  alias: '겨울 패딩',
  invoiceNumber: '604122378890',
  lostEstimatedAt: '2026-07-06T15:30:00',
  progress: 'RECEIVED',
  chatRoomId: null,
  createdAt: '2026-07-06T16:00:00',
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

// 테스트 환경의 RefreshControl 은 props 를 그리지 않아, ScrollView 에 넘긴 refreshControl 로 확인한다.
function refreshControl() {
  return screen.getByTestId('admin-home-scroll').props.refreshControl.props as {
    refreshing: boolean;
    onRefresh: () => void;
  };
}

describe('관리자 HomePage', () => {
  beforeEach(() => {
    mockFetchParcelsByZone.mockReset().mockResolvedValue(zoneGroups());
    mockFetchAllParcels.mockReset().mockResolvedValue([pendingParcel]);
    mockFetchAllReports.mockReset().mockResolvedValue([openReport]);
    mockAssignParcelZone.mockReset();
    router.push.mockClear();
    useAdminAuthStore.setState({
      user: { id: 1, email: 'admin@example.com', name: '관리자', role: 'ADMIN' },
      error: null,
    });
  });

  it('요약 카드에 도착 예정·보관 중·방치·구역 미배정 수를 보여준다', async () => {
    await renderPage();

    expect(await screen.findByLabelText('보관 중 3개')).toBeOnTheScreen();
    expect(screen.getByLabelText('방치 1개')).toBeOnTheScreen();
    expect(screen.getByLabelText('구역 미배정 1개')).toBeOnTheScreen();
    expect(await screen.findByLabelText('도착 예정 1개')).toBeOnTheScreen();
    expect(mockFetchAllParcels).toHaveBeenCalledWith({ status: 'PENDING' });
    expect(screen.getByText('관리자님')).toBeOnTheScreen();
  });

  it('처리 전 분실 신고 배너를 누르면 신고 목록으로 이동한다', async () => {
    await renderPage();

    await fireEvent.press(
      await screen.findByRole('link', { name: '처리 전 분실 신고 1건, 신고 목록 열기' }),
    );
    expect(router.push).toHaveBeenCalledWith('/reports');
  });

  it('처리 전 분실 신고가 없으면 배너를 숨긴다', async () => {
    mockFetchAllReports.mockResolvedValue([{ ...openReport, progress: 'DONE' }]);
    await renderPage();

    await screen.findByLabelText('보관 중 3개');
    await act(async () => {});
    expect(mockFetchAllReports).toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: /분실 신고/ })).toBeNull();
  });

  it('구역 칸을 누르면 그 구역의 택배 목록을 펼치고, 다시 누르면 접는다', async () => {
    await renderPage();

    const tileA = await screen.findByRole('button', { name: 'A구역, 보관 2개, 방치 1개' });
    expect(screen.queryByTestId('zone-parcel-list')).toBeNull();

    await fireEvent.press(tileA);
    const list = screen.getByTestId('zone-parcel-list');
    expect(within(list).getByText('겨울 패딩')).toBeOnTheScreen();
    expect(within(list).getByText('김민준 · 6041 2237 8890')).toBeOnTheScreen();
    expect(within(list).getByText('방치 1일 04:00')).toBeOnTheScreen();
    expect(within(list).getByText('무선 이어폰')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'B구역, 보관 0개' }));
    expect(
      within(screen.getByTestId('zone-parcel-list')).getByText(
        '이 구역에 보관 중인 택배가 없어요.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'B구역, 보관 0개' }));
    expect(screen.queryByTestId('zone-parcel-list')).toBeNull();
  });

  it('미배정 택배의 "구역 배정"에서 구역을 고르면 배정을 요청하고 목록을 다시 불러온다', async () => {
    let resolveAssign: (response: ParcelZoneAssignResponse) => void = () => {};
    mockAssignParcelZone.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAssign = resolve;
        }),
    );
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));

    // react-query 는 상태 변경을 다음 타이머에 알린다 — 느린 환경에서도 통과하게 기다린다.
    expect(await screen.findByText('C구역으로 배정하는 중…')).toBeOnTheScreen();
    await waitFor(() =>
      expect(mockAssignParcelZone).toHaveBeenCalledWith({ parcelId: 21, zone: 'C' }),
    );
    expect(screen.getByRole('radio', { name: 'A구역' })).toBeDisabled();

    // 배정 후 다시 불러오면 미배정 목록에서 빠진다.
    mockFetchParcelsByZone.mockResolvedValue(zoneGroups([]));
    await act(async () =>
      resolveAssign({ id: 21, invoiceNumber: '772099450031', zone: 'C', status: 'ARRIVED' }),
    );

    expect(await screen.findByText('구역을 배정할 택배가 없어요.')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'C구역' })).toBeNull();
    expect(mockFetchParcelsByZone).toHaveBeenCalledTimes(2);
  });

  it('구역 배정에 실패하면 실패 문구를 보여주고 선택지를 그대로 둔다', async () => {
    mockAssignParcelZone.mockRejectedValueOnce(new ApiError('택배를 찾을 수 없습니다.'));
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'D구역' }));

    expect(await screen.findByText('택배를 찾을 수 없습니다.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'D구역' })).toBeEnabled();
  });

  it('보관 현황을 불러오지 못하면 그 영역만 에러와 다시 시도를 보여주고, 다시 시도하면 현황을 보여준다', async () => {
    mockFetchParcelsByZone.mockReset();
    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchParcelsByZone.mockResolvedValueOnce(zoneGroups());
    await renderPage();

    expect(await screen.findByText('보관 현황을 불러오지 못했어요.')).toBeOnTheScreen();
    expect(screen.getByText('네트워크 오류가 발생했습니다.')).toBeOnTheScreen();
    // 다른 영역(도착 예정 수·신고 배너)은 그대로 보인다.
    expect(await screen.findByLabelText('도착 예정 1개')).toBeOnTheScreen();
    expect(screen.getByLabelText('보관 중, 값 없음')).toBeOnTheScreen();
    expect(
      screen.getByRole('link', { name: '처리 전 분실 신고 1건, 신고 목록 열기' }),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '보관 현황 다시 시도' }));

    expect(await screen.findByLabelText('보관 중 3개')).toBeOnTheScreen();
    expect(screen.queryByText('보관 현황을 불러오지 못했어요.')).toBeNull();
  });

  it('보관 현황을 다시 시도하는 동안에는 에러 대신 로딩을 보여준다', async () => {
    mockFetchParcelsByZone.mockReset();
    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchParcelsByZone.mockImplementationOnce(() => new Promise(() => {}));
    await renderPage();
    await screen.findByText('보관 현황을 불러오지 못했어요.');

    await fireEvent.press(screen.getByRole('button', { name: '보관 현황 다시 시도' }));

    expect(await screen.findByLabelText('보관 현황을 불러오는 중')).toBeOnTheScreen();
    expect(screen.queryByText('보관 현황을 불러오지 못했어요.')).toBeNull();
  });

  it('처리 전 분실 신고 수를 불러오지 못하면 안내와 다시 시도를 보여준다', async () => {
    mockFetchAllReports.mockReset();
    mockFetchAllReports.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchAllReports.mockResolvedValueOnce([openReport]);
    await renderPage();

    expect(await screen.findByText('처리 전 분실 신고 수를 불러오지 못했어요.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '처리 전 분실 신고 수 다시 시도' }));

    expect(
      await screen.findByRole('link', { name: '처리 전 분실 신고 1건, 신고 목록 열기' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('처리 전 분실 신고 수를 불러오지 못했어요.')).toBeNull();
  });

  it('이미 받은 신고 수의 새로고침이 실패하면 배너를 유지하고 실패를 알린다', async () => {
    await renderPage();
    const banner = { name: '처리 전 분실 신고 1건, 신고 목록 열기' };
    await screen.findByRole('link', banner);

    mockFetchAllReports.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    await act(async () => {
      refreshControl().onRefresh();
    });

    expect(await screen.findByText(/최신 현황을 불러오지 못해/)).toBeOnTheScreen();
    expect(screen.getByRole('link', banner)).toBeOnTheScreen();
  });

  it('도착 예정 수를 불러오지 못하면 안내와 다시 시도를 보여준다', async () => {
    mockFetchAllParcels.mockReset();
    mockFetchAllParcels.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchAllParcels.mockResolvedValueOnce([pendingParcel, { ...pendingParcel, id: 32 }]);
    await renderPage();

    expect(await screen.findByText('도착 예정 수를 불러오지 못했어요.')).toBeOnTheScreen();
    expect(screen.getByLabelText('보관 중 3개')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '도착 예정 수 다시 시도' }));

    expect(await screen.findByLabelText('도착 예정 2개')).toBeOnTheScreen();
  });

  it('당겨서 새로고침할 때만 스피너를 보여 주고, 백그라운드 재조회에는 보여 주지 않는다', async () => {
    let resolveFetch: (groups: ParcelZoneGroup[]) => void = () => {};
    const deferred = () =>
      new Promise<ParcelZoneGroup[]>((resolve) => {
        resolveFetch = resolve;
      });
    const client = queryClient();
    await renderPage(client);
    await screen.findByLabelText('보관 중 3개');

    // 구역 배정 후 무효화처럼 다른 곳에서 다시 불러올 때
    mockFetchParcelsByZone.mockImplementationOnce(deferred);
    await act(async () => {
      void client.invalidateQueries({ queryKey: ['parcel', 'admin-zones'] });
    });
    expect(refreshControl().refreshing).toBe(false);
    await act(async () => resolveFetch(zoneGroups()));

    // 사용자가 당겼을 때 — 세 영역을 모두 다시 불러온다.
    mockFetchParcelsByZone.mockImplementationOnce(deferred);
    const reportCalls = mockFetchAllReports.mock.calls.length;
    const pendingCalls = mockFetchAllParcels.mock.calls.length;
    await act(async () => {
      refreshControl().onRefresh();
    });
    expect(refreshControl().refreshing).toBe(true);
    expect(mockFetchAllReports.mock.calls.length).toBe(reportCalls + 1);
    expect(mockFetchAllParcels.mock.calls.length).toBe(pendingCalls + 1);
    await act(async () => resolveFetch(zoneGroups([])));

    expect(await screen.findByLabelText('구역 미배정 0개')).toBeOnTheScreen();
    expect(refreshControl().refreshing).toBe(false);
  });

  it('배정에 성공하면 목록을 다시 받기 전에도 그 행을 숨겨 같은 택배를 또 배정하지 못하게 한다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 21,
      invoiceNumber: '772099450031',
      zone: 'C',
      status: 'ARRIVED',
    });
    await renderPage();
    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));

    // 무효화 뒤 재조회가 끝나지 않은 상태
    mockFetchParcelsByZone.mockImplementation(() => new Promise(() => {}));
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));

    expect(await screen.findByText('구역을 배정할 택배가 없어요.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '교재 세트 구역 배정' })).toBeNull();
    expect(screen.getByLabelText('구역 미배정 0개')).toBeOnTheScreen();
    expect(mockAssignParcelZone).toHaveBeenCalledTimes(1);
  });

  it('배정한 뒤 다시 받은 목록에서 그 택배가 미배정이면 다시 보여준다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 21,
      invoiceNumber: '772099450031',
      zone: 'C',
      status: 'ARRIVED',
    });
    const client = queryClient();
    await renderPage(client);
    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));
    mockFetchParcelsByZone.mockResolvedValueOnce(zoneGroups([]));
    await fireEvent.press(screen.getByRole('radio', { name: 'C구역' }));
    await screen.findByText('구역을 배정할 택배가 없어요.');

    // 배정한 시각과 같은 ms 에 받은 목록은 배정 전 것일 수 있어 무시하므로 시각을 넘긴다.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      await client.invalidateQueries({ queryKey: ['parcel', 'admin-zones'] });
    });

    expect(await screen.findByRole('button', { name: '교재 세트 구역 배정' })).toBeOnTheScreen();
    expect(screen.getByLabelText('구역 미배정 1개')).toBeOnTheScreen();
  });

  it('구역을 리렌더 전에 연달아 눌러도 배정은 한 번만 요청한다', async () => {
    mockAssignParcelZone.mockImplementation(() => new Promise(() => {}));
    await renderPage();
    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));

    const zoneC = screen.getByRole('radio', { name: 'C구역' });
    const zoneD = screen.getByRole('radio', { name: 'D구역' });
    await act(async () => {
      void fireEvent.press(zoneC);
      void fireEvent.press(zoneD);
    });

    expect(await screen.findByText('C구역으로 배정하는 중…')).toBeOnTheScreen();
    expect(mockAssignParcelZone).toHaveBeenCalledTimes(1);
  });

  it('한 택배를 배정하는 동안 다른 택배의 "구역 배정" 버튼은 누를 수 없다', async () => {
    const other = { ...unassignedParcel, id: 22, alias: '책상 조명' };
    mockFetchParcelsByZone.mockResolvedValue(zoneGroups([unassignedParcel, other]));
    mockAssignParcelZone.mockImplementationOnce(() => new Promise(() => {}));
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '교재 세트 구역 배정' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'B구역' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '책상 조명 구역 배정' })).toBeDisabled(),
    );
  });

  it('이미 받은 현황이 있는데 새로고침이 실패하면 이전 값을 유지하고 실패를 알린다', async () => {
    await renderPage();
    await screen.findByLabelText('보관 중 3개');

    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    await act(async () => {
      refreshControl().onRefresh();
    });

    expect(await screen.findByText(/최신 현황을 불러오지 못해/)).toBeOnTheScreen();
    expect(screen.getByLabelText('보관 중 3개')).toBeOnTheScreen();
  });
});
