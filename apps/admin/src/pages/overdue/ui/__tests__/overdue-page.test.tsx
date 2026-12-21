import { ApiError } from '@taekbae/api';
import type { ParcelZoneGroup } from '@taekbae/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { OverduePage } from '../overdue-page';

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
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <OverduePage />
    </QueryClientProvider>,
  );
}

describe('OverduePage', () => {
  beforeEach(() => {
    mockFetchParcelsByZone.mockReset().mockResolvedValue(groups);
  });

  it('방치된 택배 전체를 오래된 순으로 보여준다 (24시간이 안 지난 택배는 뺀다)', async () => {
    await renderPage();

    expect(await screen.findByText('방치된 택배 3개')).toBeOnTheScreen();
    expect(screen.getByText('겨울 패딩 · C구역')).toBeOnTheScreen();
    expect(screen.getByText('문제집 · 구역 미배정')).toBeOnTheScreen();
    const names = screen.getAllByText(/^(박서연|김민준|이도윤|최서준)$/);
    expect(names.map((node) => node.props.children)).toEqual(['박서연', '김민준', '이도윤']);
  });

  it('TOP 3 로 자르지 않고 모두 보여준다', async () => {
    mockFetchParcelsByZone.mockResolvedValue([
      {
        zone: 'B',
        count: 4,
        parcels: [
          parcel(11, '가', '하나', 30),
          parcel(12, '나', '둘', 40),
          parcel(13, '다', '셋', 50),
          parcel(14, '라', '넷', 60),
        ],
      },
    ]);
    await renderPage();

    expect(await screen.findByText('방치된 택배 4개')).toBeOnTheScreen();
    expect(screen.getByText('넷 · B구역')).toBeOnTheScreen();
    expect(screen.getByText('하나 · B구역')).toBeOnTheScreen();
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

    await fireEvent.press(await screen.findByRole('button', { name: '방치된 택배 다시 시도' }));
    expect(await screen.findByText('방치된 택배 3개')).toBeOnTheScreen();
  });
});
