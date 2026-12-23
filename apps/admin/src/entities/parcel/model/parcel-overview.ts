import type { Parcel } from '@taekbae/types';
import {
  formatMonthDayTime,
  getElapsedMs,
  localDateTimeToDate,
  toDeviceArrivedAt,
} from '@taekbae/utils';

import { formatOverdueFor } from '../lib/format';

/** 방치 기준 — 도착 후 24시간. 사용자 앱·방치 순위(`GET /parcel/unclaimed/ranking`)와 같은 기준이다. */
const OVERDUE_MS = 24 * 60 * 60 * 1000;

/** 보관 중(ARRIVED)인 택배 한 건의 화면 모델. */
export interface StoredParcel {
  id: number;
  alias: string;
  ownerName: string;
  invoiceNumber: string;
  /** 도착 시각 `07.06 16:40`. 서버가 주지 않으면 undefined. */
  arrivedAt?: string;
  /** 도착한 순간을 기기 시계로 나타낸 값. 지난 시간을 실시간으로 셀 때만 쓴다(표시는 `arrivedAt`). 알 수 없으면 null. */
  deviceArrivedAt: Date | null;
  /** 방치된 시간 `1일 03:24`. 방치(도착 후 24시간 경과)가 아니면 undefined. */
  overdueFor?: string;
  /** 도착 후 24시간이 지났는지. */
  isOverdue: boolean;
}

/** 관리자 홈의 보관 현황 — 보관 중인 택배 목록과 요약 수. */
export interface AdminParcelOverview {
  /** 보관 중인 택배 전체, 최근 도착순. */
  stored: StoredParcel[];
  /** 방치된 택배 전체, 오래 방치된 순. */
  overdue: StoredParcel[];
  /** 보관 중인 택배 수. */
  storedCount: number;
  /** 보관 중 방치된 택배 수. */
  overdueCount: number;
}

function toStoredParcel(parcel: Parcel, now: Date, receivedAt: number): StoredParcel {
  const arrivedAt = parcel.arrivedAt ? localDateTimeToDate(parcel.arrivedAt) : null;
  // 서버 unclaimedDays 는 날짜 차이라 자정이 지나면 바로 1 이 된다 — 24시간 기준과 어긋나 쓰지 않는다.
  const deviceArrivedAt = toDeviceArrivedAt(parcel, receivedAt);
  const elapsed = deviceArrivedAt && getElapsedMs(deviceArrivedAt, now.getTime(), receivedAt);
  const isOverdue = elapsed !== null && elapsed >= OVERDUE_MS;

  return {
    id: parcel.id,
    alias: parcel.alias,
    ownerName: parcel.ownerName ?? '이름 없음',
    invoiceNumber: parcel.invoiceNumber,
    arrivedAt: arrivedAt ? formatMonthDayTime(arrivedAt) : undefined,
    deviceArrivedAt,
    overdueFor: isOverdue && elapsed !== null ? formatOverdueFor(elapsed) : undefined,
    isOverdue,
  };
}

/**
 * `GET /parcel?status=ARRIVED` 응답을 관리자 홈 모델로 바꾼다.
 *
 * @param receivedAt 응답을 받은 기기 시각(ms)
 */
export function toAdminParcelOverview(
  parcels: readonly Parcel[],
  now: Date,
  receivedAt: number,
): AdminParcelOverview {
  const arrivedTime = (parcel: StoredParcel) => parcel.deviceArrivedAt?.getTime() ?? 0;
  const stored = parcels
    .map((parcel) => toStoredParcel(parcel, now, receivedAt))
    .sort((a, b) => arrivedTime(b) - arrivedTime(a) || b.id - a.id);
  const overdue = stored.filter((parcel) => parcel.isOverdue).reverse();

  return {
    stored,
    overdue,
    storedCount: stored.length,
    overdueCount: overdue.length,
  };
}
