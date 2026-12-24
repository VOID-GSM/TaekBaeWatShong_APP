import type { Parcel as ServerParcel } from '@taekbae/types';
import {
  formatMonthDayTime,
  getElapsedMs,
  localDateTimeToDate,
  toDeviceArrivedAt,
} from '@taekbae/utils';

import { formatOverdueFor } from './overdue-rank';
import type { Parcel, ParcelStatus, ParcelSummary } from './parcel';

const DAY_MS = 24 * 60 * 60 * 1000;

const toDate = (value: string | null | undefined) => (value ? localDateTimeToDate(value) : null);

/**
 * 방치 기준 — 도착 후 24시간. 방치 순위(`GET /parcel/unclaimed/ranking`)와 같은 기준이다.
 * 서버 `unclaimedDays` 는 날짜 차이라 도착한 날 자정이 지나면 바로 1 이 되어 이 기준과 어긋나므로 쓰지 않는다.
 */
function toStatus(parcel: ServerParcel, elapsedMs: number | null): ParcelStatus | null {
  switch (parcel.status) {
    case 'PENDING':
      return 'inTransit';
    case 'ARRIVED':
      return elapsedMs !== null && elapsedMs >= DAY_MS ? 'overdue' : 'arrived';
    case 'CLAIMED':
      return 'claimed';
    default:
      return null;
  }
}

/**
 * 서버 택배 목록을 카드용 모델로 바꾼다. 앱이 모르는 상태의 택배는 잘못 표시하지 않도록 뺀다.
 * `arrivedAt` 은 시각 표시에만 쓰고, 지난 시간·방치는 서버가 준 경과 초로 계산한다.
 *
 * @param receivedAt 응답을 받은 기기 시각(ms)
 */
export function toParcelCards(
  parcels: readonly ServerParcel[],
  now: Date,
  receivedAt: number,
): Parcel[] {
  return parcels.flatMap((parcel) => {
    const arrivedAt = toDate(parcel.arrivedAt);
    const claimedAt = toDate(parcel.claimedAt);
    // 수령된 택배는 지난 시간을 세지 않는다.
    const deviceArrivedAt =
      parcel.status === 'ARRIVED' ? toDeviceArrivedAt(parcel, receivedAt) : null;
    const elapsedMs = deviceArrivedAt && getElapsedMs(deviceArrivedAt, now.getTime(), receivedAt);
    const status = toStatus(parcel, elapsedMs);
    if (status === null) return [];

    return [
      {
        id: parcel.id,
        name: parcel.alias,
        carrier: parcel.deliveryCompany,
        trackingNumber: parcel.invoiceNumber,
        status,
        createdAt: toDate(parcel.createdAt),
        arrivedAt: arrivedAt ? formatMonthDayTime(arrivedAt) : undefined,
        timeLabel: elapsedMs !== null ? formatOverdueFor(elapsedMs) : undefined,
        claimedAt: claimedAt ? formatMonthDayTime(claimedAt) : undefined,
        ownerName: parcel.ownerName ?? undefined,
        delegateName: parcel.delegateName ?? undefined,
      },
    ];
  });
}

/** 홈 상단 요약 — 전체·보관 중(방치 포함)·방치 개수. */
export function summarizeParcels(parcels: readonly Parcel[]): ParcelSummary {
  return {
    total: parcels.length,
    arrived: parcels.filter((p) => p.status === 'arrived' || p.status === 'overdue').length,
    overdue: parcels.filter((p) => p.status === 'overdue').length,
  };
}
