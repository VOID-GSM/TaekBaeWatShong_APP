import type { Parcel } from '@taekbae/types';

import { toAdminParcelOverview } from '../parcel-overview';

const now = new Date(2026, 6, 7, 12, 0);
const toOverview = (parcels: Parcel[]) => toAdminParcelOverview(parcels, now, now.getTime());

function parcel(overrides: Partial<Parcel> = {}): Parcel {
  return {
    id: 1,
    deliveryCompany: 'CJ대한통운',
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    ownerName: '홍길동',
    status: 'ARRIVED',
    arrivedAt: '2026-07-07T09:48:00',
    unclaimedDays: 0,
    ...overrides,
  };
}

describe('toAdminParcelOverview', () => {
  it('서버 택배를 보관 중 택배 모델로 옮긴다', () => {
    const overview = toOverview([parcel()]);

    expect(overview.stored).toEqual([
      {
        id: 1,
        alias: '겨울 패딩',
        ownerName: '홍길동',
        invoiceNumber: '604122378890',
        arrivedAt: '07.07 09:48',
        deviceArrivedAt: new Date(2026, 6, 7, 9, 48),
        overdueFor: undefined,
        isOverdue: false,
      },
    ]);
  });

  it('주인 이름이 없으면 "이름 없음"으로 보여 준다', () => {
    const overview = toOverview([parcel({ ownerName: null })]);

    expect(overview.stored[0]?.ownerName).toBe('이름 없음');
  });

  it('도착 후 24시간이 지나면 방치로 보고 방치 시간을 붙인다', () => {
    const overview = toOverview([
      parcel({ id: 1, arrivedAt: '2026-07-06T12:00:00' }),
      parcel({ id: 2, arrivedAt: '2026-07-06T12:01:00' }),
      parcel({ id: 3, arrivedAt: '2026-07-04T08:36:00' }),
    ]);

    const byId = new Map(overview.stored.map((p) => [p.id, p]));
    expect([1, 2, 3].map((id) => [byId.get(id)?.isOverdue, byId.get(id)?.overdueFor])).toEqual([
      [true, '1일 00:00'],
      [false, undefined],
      [true, '3일 03:24'],
    ]);
    expect(overview.overdueCount).toBe(2);
  });

  it('서버가 경과 초를 주면 arrivedAt 대신 그 값으로 방치와 지난 시간을 계산한다', () => {
    const overview = toOverview([
      // 기기 시계로는 1시간 전이지만 서버 기준 27시간째
      parcel({ id: 1, arrivedAt: '2026-07-07T11:00:00', elapsedSeconds: 97_200 }),
      // 기기 시계로는 이틀 전이지만 서버 기준 1시간째
      parcel({ id: 2, arrivedAt: '2026-07-05T11:00:00', elapsedSeconds: 3_600 }),
    ]);

    expect(overview.stored.map((p) => [p.id, p.isOverdue, p.overdueFor])).toEqual([
      [2, false, undefined],
      [1, true, '1일 03:00'],
    ]);
    expect(overview.stored[1]).toMatchObject({
      arrivedAt: '07.07 11:00',
      deviceArrivedAt: new Date(2026, 6, 6, 9, 0),
    });
  });

  it('서버 unclaimedDays 는 방치 판단에 쓰지 않는다', () => {
    const overview = toOverview([
      // 어제 23시 도착 → 날짜 차이는 1 이지만 13시간째
      parcel({ id: 1, arrivedAt: '2026-07-06T23:00:00', unclaimedDays: 1 }),
      parcel({ id: 2, arrivedAt: '2026-07-01T11:00:00', unclaimedDays: 0 }),
    ]);

    expect(overview.stored.map((p) => [p.id, p.isOverdue])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('도착 시각이 없거나 형식이 다르면 방치가 아니고 도착 시각도 비운다', () => {
    const overview = toOverview([
      parcel({ id: 1, arrivedAt: null }),
      parcel({ id: 2, arrivedAt: 'x' }),
    ]);

    expect(overview.stored.map((p) => [p.arrivedAt, p.isOverdue])).toEqual([
      [undefined, false],
      [undefined, false],
    ]);
  });

  it('보관 중 전체는 최근 도착순, 방치 목록은 오래된 순으로 만들고 요약 수를 센다', () => {
    const overview = toOverview([
      parcel({ id: 1, arrivedAt: '2026-07-05T12:00:00' }),
      parcel({ id: 2, arrivedAt: '2026-07-07T11:00:00' }),
      parcel({ id: 3, arrivedAt: '2026-07-01T12:00:00' }),
      parcel({ id: 4, arrivedAt: '2026-07-06T11:00:00' }),
      parcel({ id: 5, arrivedAt: '2026-07-03T12:00:00' }),
      parcel({ id: 6, arrivedAt: null }),
    ]);

    expect(overview.stored.map((p) => p.id)).toEqual([2, 4, 1, 5, 3, 6]);
    expect(overview.overdue.map((p) => p.id)).toEqual([3, 5, 1, 4]);
    expect(overview).toMatchObject({ storedCount: 6, overdueCount: 4 });
  });

  it('보관 중인 택배가 없으면 빈 현황을 돌려준다', () => {
    expect(toOverview([])).toEqual({ stored: [], overdue: [], storedCount: 0, overdueCount: 0 });
  });
});
