import type { Parcel as ServerParcel } from '@taekbae/types';

import { summarizeParcels, toParcelCards } from '../parcel-card';

function serverParcel(overrides: Partial<ServerParcel>): ServerParcel {
  return {
    id: 1,
    deliveryCompany: 'CJ대한통운',
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    status: 'PENDING',
    createdAt: '2026-07-01T10:00:00',
    ...overrides,
  };
}

const now = new Date(2026, 6, 7, 12, 0);
const toCards = (parcels: ServerParcel[]) => toParcelCards(parcels, now, now.getTime());

describe('toParcelCards', () => {
  it('서버 필드를 카드 모델로 옮긴다', () => {
    const [card] = toCards([
      serverParcel({ status: 'ARRIVED', zone: 'A', arrivedAt: '2026-07-07T09:48:00' }),
    ]);

    expect(card).toEqual({
      id: 1,
      name: '겨울 패딩',
      carrier: 'CJ대한통운',
      trackingNumber: '604122378890',
      status: 'arrived',
      createdAt: new Date(2026, 6, 1, 10),
      zone: 'A',
      arrivedAt: '07.07 09:48',
      timeLabel: '0일 02:12',
      claimedAt: undefined,
    });
  });

  it('PENDING 은 배송중, CLAIMED 는 수령 완료', () => {
    const cards = toCards([
      serverParcel({ id: 1, status: 'PENDING' }),
      serverParcel({ id: 2, status: 'CLAIMED', claimedAt: '2026-07-06T18:20:00' }),
    ]);

    expect(cards.map((c) => c.status)).toEqual(['inTransit', 'claimed']);
    expect(cards[1]?.claimedAt).toBe('07.06 18:20');
  });

  it('도착 후 24시간이 지났는지로 방치를 판단한다', () => {
    const cards = toCards([
      serverParcel({ id: 1, status: 'ARRIVED', arrivedAt: '2026-07-06T12:00:00' }),
      serverParcel({ id: 2, status: 'ARRIVED', arrivedAt: '2026-07-06T12:01:00' }),
    ]);

    expect(cards.map((c) => c.status)).toEqual(['overdue', 'arrived']);
  });

  it('서버 unclaimedDays 는 방치 판단에 쓰지 않는다 (자정이 지나 1 이어도 24시간 전이면 보관 중)', () => {
    const cards = toCards([
      // 어제 23시 도착 → 서버는 날짜 차이로 1 을 주지만 아직 13시간째
      serverParcel({
        id: 1,
        status: 'ARRIVED',
        arrivedAt: '2026-07-06T23:00:00',
        unclaimedDays: 1,
      }),
      serverParcel({
        id: 2,
        status: 'ARRIVED',
        arrivedAt: '2026-07-01T11:00:00',
        unclaimedDays: 0,
      }),
    ]);

    expect(cards.map((c) => c.status)).toEqual(['arrived', 'overdue']);
  });

  it('서버가 경과 초를 주면 arrivedAt 대신 그 값으로 지난 시간과 방치를 판단한다', () => {
    const cards = toCards([
      // 기기 시계로는 1시간 전이지만 서버 기준 27시간째
      serverParcel({
        id: 1,
        status: 'ARRIVED',
        arrivedAt: '2026-07-07T11:00:00',
        elapsedSeconds: 97_200,
        isOverdue: true,
      }),
      // 기기 시계로는 이틀 전이지만 서버 기준 1시간째
      serverParcel({
        id: 2,
        status: 'ARRIVED',
        arrivedAt: '2026-07-05T11:00:00',
        elapsedSeconds: 3_600,
        isOverdue: false,
      }),
    ]);

    expect(cards.map((c) => [c.status, c.timeLabel])).toEqual([
      ['overdue', '1일 03:00'],
      ['arrived', '0일 01:00'],
    ]);
    expect(cards[0]?.arrivedAt).toBe('07.07 11:00');
  });

  it('응답을 받은 뒤 화면을 켜 둔 동안 24시간이 지나면 방치로 바뀐다', () => {
    const parcel = serverParcel({ status: 'ARRIVED', elapsedSeconds: 86_400 - 60 });
    const receivedAt = now.getTime();
    const later = new Date(receivedAt + 60_000);

    expect(toParcelCards([parcel], now, receivedAt)[0]?.status).toBe('arrived');
    expect(toParcelCards([parcel], later, receivedAt)[0]?.status).toBe('overdue');
  });

  it('수령된 택배는 지난 시간을 계산하지 않는다', () => {
    const cards = toCards([
      serverParcel({ id: 1, status: 'CLAIMED', arrivedAt: '2026-07-05T11:00:00' }),
      serverParcel({
        id: 2,
        status: 'CLAIMED',
        arrivedAt: '2026-07-05T11:00:00',
        elapsedSeconds: null,
      }),
    ]);

    expect(cards.map((c) => [c.status, c.timeLabel])).toEqual([
      ['claimed', undefined],
      ['claimed', undefined],
    ]);
  });

  it('모르는 상태의 택배는 뺀다', () => {
    expect(toCards([serverParcel({ status: 'RETURNED' })])).toEqual([]);
  });
});

describe('summarizeParcels', () => {
  it('전체·보관 중(방치 포함)·방치 개수를 센다', () => {
    const cards = toCards([
      serverParcel({ id: 1, status: 'PENDING' }),
      serverParcel({ id: 2, status: 'ARRIVED', arrivedAt: '2026-07-07T11:00:00' }),
      serverParcel({ id: 3, status: 'ARRIVED', arrivedAt: '2026-07-01T11:00:00' }),
      serverParcel({ id: 4, status: 'CLAIMED' }),
    ]);

    expect(summarizeParcels(cards)).toEqual({ total: 4, arrived: 2, overdue: 1 });
  });
});
