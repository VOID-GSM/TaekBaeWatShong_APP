import { ApiError } from '@taekbae/api';
import type {
  ParcelZoneAssignRequest,
  ParcelZoneAssignResponse,
  ParcelZoneGroup,
} from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ZonePage } from '../zone-page';

const mockFetchParcelsByZone = jest.fn<Promise<ParcelZoneGroup[]>, []>();
const mockAssignParcelZone = jest.fn<
  Promise<ParcelZoneAssignResponse>,
  [ParcelZoneAssignRequest]
>();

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
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return { useRouter: () => router, router };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const { router } = jest.requireMock<{
  router: { back: jest.Mock; replace: jest.Mock; canGoBack: jest.Mock };
}>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(30_000);

const HOUR_MS = 60 * 60 * 1000;
function hoursAgo(hours: number): string {
  const date = new Date(Date.now() - hours * HOUR_MS);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const parcel = (id: number, ownerName: string, alias: string, hours: number) => ({
  id,
  invoiceNumber: '604122378890',
  alias,
  ownerName,
  arrivedAt: hoursAgo(hours),
  unclaimedDays: 0,
});

const groups: ParcelZoneGroup[] = [
  { zone: 'A', count: 2, parcels: [parcel(1, '이도윤', '신발', 30), parcel(2, '최서준', '컵', 2)] },
  { zone: 'C', count: 1, parcels: [parcel(3, '박서연', '겨울 패딩', 79)] },
  { zone: null, count: 1, parcels: [parcel(4, '김민준', '문제집', 49)] },
];

const clients: QueryClient[] = [];
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

async function renderPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <ZonePage />
    </QueryClientProvider>,
  );
}

describe('ZonePage', () => {
  beforeEach(() => {
    mockFetchParcelsByZone.mockReset().mockResolvedValue(groups);
    mockAssignParcelZone.mockReset();
    router.back.mockClear();
    router.replace.mockClear();
  });

  it('구역별 보관 수와 총 개수를 보여준다 (구역 미배정은 세지 않는다)', async () => {
    await renderPage();

    expect(await screen.findByText('총 3개')).toBeOnTheScreen();
    expect(screen.getByText('왼쪽 선반')).toBeOnTheScreen();
    expect(screen.getByText('오른쪽 선반')).toBeOnTheScreen();
    expect(screen.getByLabelText('A구역 보관 중 2개')).toBeOnTheScreen();
    expect(screen.getByLabelText('F구역 보관 중 0개')).toBeOnTheScreen();
  });

  it('방치자를 오래된 순으로 보여준다', async () => {
    await renderPage();

    expect(await screen.findByText('겨울 패딩 · C구역')).toBeOnTheScreen();
    expect(screen.getByText('문제집 · 구역 미배정')).toBeOnTheScreen();
    const names = screen.getAllByText(/^(박서연|김민준|이도윤|최서준)$/);
    expect(names.map((node) => node.props.children)).toEqual(['박서연', '김민준', '이도윤']);
  });

  it('구역 미배정 택배를 보여주고, 구역을 배정하면 목록을 다시 받기 전에도 뺀다', async () => {
    mockAssignParcelZone.mockResolvedValueOnce({
      id: 4,
      invoiceNumber: '604122378890',
      zone: 'B',
      status: 'ARRIVED',
    });
    await renderPage();
    expect(await screen.findByText('구역 미배정 택배 1개')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '김민준 604122378890 구역 배정' }));
    // 무효화 뒤 재조회가 끝나지 않은 상태
    mockFetchParcelsByZone.mockImplementation(() => new Promise(() => {}));
    await fireEvent.press(screen.getByRole('radio', { name: 'B구역' }));

    expect(await screen.findByText('구역을 배정할 택배가 없어요.')).toBeOnTheScreen();
    expect(screen.getByText('구역 미배정 택배 0개')).toBeOnTheScreen();
    expect(mockAssignParcelZone).toHaveBeenCalledWith({ parcelId: 4, zone: 'B' });
  });

  it('구역 배정에 실패하면 실패 문구를 보여주고 목록에 그대로 둔다', async () => {
    // 앞 테스트의 배정 기록(스토어)과 겹치지 않게 다른 택배를 쓴다.
    mockFetchParcelsByZone.mockResolvedValue([
      { zone: null, count: 1, parcels: [parcel(5, '정하윤', '키보드', 3)] },
    ]);
    mockAssignParcelZone.mockRejectedValueOnce(new ApiError('존재하지 않는 택배 ID입니다.'));
    await renderPage();

    await fireEvent.press(
      await screen.findByRole('button', { name: '정하윤 604122378890 구역 배정' }),
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'A구역' }));

    expect(await screen.findByText('존재하지 않는 택배 ID입니다.')).toBeOnTheScreen();
    expect(screen.getByText('구역 미배정 택배 1개')).toBeOnTheScreen();
  });

  it('뒤로가기를 누르면 이전 화면으로, 이전 화면이 없으면 홈으로 간다', async () => {
    await renderPage();
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.back).toHaveBeenCalledTimes(1);

    router.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole('button', { name: '뒤로가기' }));
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('방치된 택배가 없으면 안내를 보여준다', async () => {
    mockFetchParcelsByZone.mockResolvedValue([]);
    await renderPage();

    expect(await screen.findByText('방치된 택배가 없어요.')).toBeOnTheScreen();
  });

  it('불러오지 못하면 에러를 보여주고 다시 시도할 수 있다', async () => {
    mockFetchParcelsByZone.mockReset();
    mockFetchParcelsByZone.mockRejectedValueOnce(new ApiError('네트워크 오류가 발생했습니다.'));
    mockFetchParcelsByZone.mockResolvedValueOnce(groups);
    await renderPage();

    await fireEvent.press(await screen.findByRole('button', { name: '구역별 택배 다시 시도' }));
    expect(await screen.findByText('총 3개')).toBeOnTheScreen();
  });
});
