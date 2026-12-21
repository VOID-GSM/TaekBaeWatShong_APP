import { ApiError } from '@taekbae/api';
import type { ParcelZoneGroup } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ZonePage } from '../zone-page';

const mockFetchParcelsByZone = jest.fn<Promise<ParcelZoneGroup[]>, []>();

jest.mock('@taekbae/api', () => {
  const actual = jest.requireActual('@taekbae/api');
  return {
    ...actual,
    parcelQueries: {
      ...actual.parcelQueries,
      adminZones: () => ({
        queryKey: ['parcel', 'admin-zones'],
        queryFn: () => mockFetchParcelsByZone(),
      }),
    },
  };
});

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return { useRouter: () => router, router };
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

  it('구역 미배정 택배 목록과 구역 배정 버튼은 없다', async () => {
    await renderPage();
    expect(await screen.findByText('총 3개')).toBeOnTheScreen();

    expect(screen.queryByText(/구역 미배정 택배/)).toBeNull();
    expect(screen.queryByRole('button', { name: /구역 배정$/ })).toBeNull();
  });

  it('탭 화면이라 뒤로가기 버튼이 없다', async () => {
    await renderPage();
    expect(await screen.findByText('총 3개')).toBeOnTheScreen();

    expect(screen.queryByRole('button', { name: '뒤로가기' })).not.toBeOnTheScreen();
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
