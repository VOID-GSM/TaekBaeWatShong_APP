import type { ParcelZoneGroup, ParcelZoneGroupParcel } from '@taekbae/types';

import { toAdminParcelOverview } from '../parcel-overview';

const now = new Date(2026, 6, 7, 12, 0);
const toOverview = (groups: ParcelZoneGroup[]) => toAdminParcelOverview(groups, now, now.getTime());

function parcel(overrides: Partial<ParcelZoneGroupParcel> = {}): ParcelZoneGroupParcel {
  return {
    id: 1,
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    ownerName: '홍길동',
    arrivedAt: '2026-07-07T09:48:00',
    unclaimedDays: 0,
    ...overrides,
  };
}

function group(zone: string | null, parcels: ParcelZoneGroupParcel[] = []): ParcelZoneGroup {
  return { zone, count: parcels.length, parcels };
}

const allZones = (overrides: Record<string, ParcelZoneGroupParcel[]> = {}) => [
  ...['A', 'B', 'C', 'D', 'E', 'F'].map((zone) => group(zone, overrides[zone])),
  group(null, overrides.unassigned),
];

describe('toAdminParcelOverview', () => {
  it('서버 택배를 보관 중 택배 모델로 옮긴다', () => {
    const overview = toOverview(allZones({ A: [parcel()] }));

    expect(overview.zones[0]?.parcels).toEqual([
      {
        id: 1,
        alias: '겨울 패딩',
        ownerName: '홍길동',
        invoiceNumber: '604122378890',
        zone: 'A',
        arrivedAt: '07.07 09:48',
        deviceArrivedAt: new Date(2026, 6, 7, 9, 48),
        overdueFor: undefined,
        isOverdue: false,
      },
    ]);
  });

  it('도착 후 24시간이 지나면 방치로 보고 방치 시간을 붙인다', () => {
    const overview = toOverview(
      allZones({
        B: [
          parcel({ id: 1, arrivedAt: '2026-07-06T12:00:00' }),
          parcel({ id: 2, arrivedAt: '2026-07-06T12:01:00' }),
          parcel({ id: 3, arrivedAt: '2026-07-04T08:36:00' }),
        ],
      }),
    );

    const parcels = overview.zones[1]?.parcels ?? [];
    expect(parcels.map((p) => [p.isOverdue, p.overdueFor])).toEqual([
      [true, '1일 00:00'],
      [false, undefined],
      [true, '3일 03:24'],
    ]);
    expect(overview.zones[1]?.overdueCount).toBe(2);
  });

  it('서버가 경과 초를 주면 arrivedAt 대신 그 값으로 방치와 지난 시간을 계산한다', () => {
    const overview = toOverview(
      allZones({
        A: [
          // 기기 시계로는 1시간 전이지만 서버 기준 27시간째
          parcel({ id: 1, arrivedAt: '2026-07-07T11:00:00', elapsedSeconds: 97_200 }),
          // 기기 시계로는 이틀 전이지만 서버 기준 1시간째
          parcel({ id: 2, arrivedAt: '2026-07-05T11:00:00', elapsedSeconds: 3_600 }),
        ],
      }),
    );

    expect(overview.zones[0]?.parcels.map((p) => [p.isOverdue, p.overdueFor])).toEqual([
      [true, '1일 03:00'],
      [false, undefined],
    ]);
    expect(overview.zones[0]?.parcels[0]).toMatchObject({
      arrivedAt: '07.07 11:00',
      deviceArrivedAt: new Date(2026, 6, 6, 9, 0),
    });
    expect(overview.stored.map((p) => p.id)).toEqual([2, 1]);
  });

  it('서버 unclaimedDays 는 방치 판단에 쓰지 않는다', () => {
    const overview = toOverview(
      allZones({
        C: [
          // 어제 23시 도착 → 날짜 차이는 1 이지만 13시간째
          parcel({ id: 1, arrivedAt: '2026-07-06T23:00:00', unclaimedDays: 1 }),
          parcel({ id: 2, arrivedAt: '2026-07-01T11:00:00', unclaimedDays: 0 }),
        ],
      }),
    );

    expect(overview.zones[2]?.parcels.map((p) => p.isOverdue)).toEqual([false, true]);
  });

  it('도착 시각이 없거나 형식이 다르면 방치가 아니고 도착 시각도 비운다', () => {
    const overview = toOverview(
      allZones({ D: [parcel({ id: 1, arrivedAt: null }), parcel({ id: 2, arrivedAt: 'x' })] }),
    );

    expect(overview.zones[3]?.parcels.map((p) => [p.arrivedAt, p.isOverdue])).toEqual([
      [undefined, false],
      [undefined, false],
    ]);
  });

  it('A~F 와 미배정 묶음을 나누고 요약 수를 센다', () => {
    const overview = toOverview(
      allZones({
        A: [parcel({ id: 1 }), parcel({ id: 2, arrivedAt: '2026-07-05T12:00:00' })],
        F: [parcel({ id: 3 })],
        unassigned: [parcel({ id: 4, arrivedAt: '2026-07-01T12:00:00' }), parcel({ id: 5 })],
      }),
    );

    expect(overview.zones.map((z) => [z.zone, z.count, z.overdueCount])).toEqual([
      ['A', 2, 1],
      ['B', 0, 0],
      ['C', 0, 0],
      ['D', 0, 0],
      ['E', 0, 0],
      ['F', 1, 0],
    ]);
    expect(overview.unassigned).toMatchObject({ zone: null, count: 2, overdueCount: 1 });
    expect(overview.unassigned.parcels.map((p) => p.zone)).toEqual([null, null]);
    expect(overview).toMatchObject({ storedCount: 5, overdueCount: 2 });
  });

  it('보관 중 전체는 최근 도착순, 방치 순위는 오래된 순 3개로 만든다', () => {
    const overview = toOverview(
      allZones({
        A: [
          parcel({ id: 1, arrivedAt: '2026-07-05T12:00:00' }),
          parcel({ id: 2, arrivedAt: '2026-07-07T11:00:00' }),
        ],
        C: [
          parcel({ id: 3, arrivedAt: '2026-07-01T12:00:00' }),
          parcel({ id: 4, arrivedAt: '2026-07-06T11:00:00' }),
        ],
        unassigned: [
          parcel({ id: 5, arrivedAt: '2026-07-03T12:00:00' }),
          parcel({ id: 6, arrivedAt: null }),
        ],
      }),
    );

    expect(overview.stored.map((p) => p.id)).toEqual([2, 4, 1, 5, 3, 6]);
    expect(overview.overdueTop.map((p) => p.id)).toEqual([3, 5, 1]);
  });

  it('개수는 서버 count 를 따른다', () => {
    const groups = allZones();
    groups[0] = { zone: 'A', count: 3, parcels: [parcel()] };

    const overview = toOverview(groups);

    expect(overview.zones[0]?.count).toBe(3);
    expect(overview.storedCount).toBe(3);
  });

  it('서버가 빠뜨린 구역은 빈 묶음으로 채우고, 새 구역은 A~F 뒤에 붙인다', () => {
    const overview = toOverview([group('G', [parcel({ id: 9 })]), group('C', [parcel()])]);

    expect(overview.zones.map((z) => [z.zone, z.count])).toEqual([
      ['A', 0],
      ['B', 0],
      ['C', 1],
      ['D', 0],
      ['E', 0],
      ['F', 0],
      ['G', 1],
    ]);
    expect(overview.unassigned).toEqual({ zone: null, count: 0, overdueCount: 0, parcels: [] });
    expect(overview).toMatchObject({ storedCount: 2 });
  });
});
