import type { ParcelZoneGroup, ParcelZoneGroupParcel } from '@taekbae/types';
import {
  formatMonthDayTime,
  getElapsedMs,
  localDateTimeToDate,
  toDeviceArrivedAt,
} from '@taekbae/utils';

import { formatOverdueFor } from '../lib/format';
import { ZONES } from './zone';

/** 방치 기준 — 도착 후 24시간. 사용자 앱·방치 순위(`GET /parcel/unclaimed/ranking`)와 같은 기준이다. */
const OVERDUE_MS = 24 * 60 * 60 * 1000;

/** 방치자 순위에 보여 줄 수. */
const OVERDUE_TOP_COUNT = 3;

/** 보관 중(ARRIVED)인 택배 한 건의 화면 모델. */
export interface StoredParcel {
  id: number;
  alias: string;
  ownerName: string;
  invoiceNumber: string;
  /** 보관 구역. 미배정이면 null. */
  zone: string | null;
  /** 도착 시각 `07.06 16:40`. 서버가 주지 않으면 undefined. */
  arrivedAt?: string;
  /** 도착한 순간을 기기 시계로 나타낸 값. 지난 시간을 실시간으로 셀 때만 쓴다(표시는 `arrivedAt`). 알 수 없으면 null. */
  deviceArrivedAt: Date | null;
  /** 방치된 시간 `1일 03:24`. 방치(도착 후 24시간 경과)가 아니면 undefined. */
  overdueFor?: string;
  /** 도착 후 24시간이 지났는지. */
  isOverdue: boolean;
}

/** 구역 하나의 보관 현황. */
export interface ZoneStock {
  /** 보관 구역. 미배정 묶음이면 null. */
  zone: string | null;
  count: number;
  overdueCount: number;
  parcels: StoredParcel[];
}

/** 관리자 홈의 보관 현황 — 구역별 묶음과 요약 수. */
export interface AdminParcelOverview {
  /** A~F 순서. 서버에만 있는 새 구역은 그 뒤에 서버 순서대로 붙는다. */
  zones: ZoneStock[];
  /** 구역 미배정 묶음 (없으면 빈 묶음). */
  unassigned: ZoneStock;
  /** 보관 중인 택배 전체 (미배정 포함), 최근 도착순. */
  stored: StoredParcel[];
  /** 가장 오래 방치된 택배 최대 3개, 오래된 순. */
  overdueTop: StoredParcel[];
  /** 보관 중인 택배 수 (미배정 포함). */
  storedCount: number;
  /** 보관 중 방치된 택배 수 (미배정 포함). */
  overdueCount: number;
}

function toStoredParcel(
  parcel: ParcelZoneGroupParcel,
  zone: string | null,
  now: Date,
  receivedAt: number,
): StoredParcel {
  const arrivedAt = parcel.arrivedAt ? localDateTimeToDate(parcel.arrivedAt) : null;
  // 서버 unclaimedDays 는 날짜 차이라 자정이 지나면 바로 1 이 된다 — 24시간 기준과 어긋나 쓰지 않는다.
  const deviceArrivedAt = toDeviceArrivedAt(parcel, receivedAt);
  const elapsed = deviceArrivedAt && getElapsedMs(deviceArrivedAt, now.getTime(), receivedAt);
  const isOverdue = elapsed !== null && elapsed >= OVERDUE_MS;

  return {
    id: parcel.id,
    alias: parcel.alias,
    ownerName: parcel.ownerName,
    invoiceNumber: parcel.invoiceNumber,
    zone,
    arrivedAt: arrivedAt ? formatMonthDayTime(arrivedAt) : undefined,
    deviceArrivedAt,
    overdueFor: isOverdue && elapsed !== null ? formatOverdueFor(elapsed) : undefined,
    isOverdue,
  };
}

function toZoneStock(group: ParcelZoneGroup, now: Date, receivedAt: number): ZoneStock {
  const parcels = group.parcels.map((parcel) =>
    toStoredParcel(parcel, group.zone, now, receivedAt),
  );
  return {
    zone: group.zone,
    count: group.count,
    overdueCount: parcels.filter((parcel) => parcel.isOverdue).length,
    parcels,
  };
}

const emptyStock = (zone: string | null): ZoneStock => ({
  zone,
  count: 0,
  overdueCount: 0,
  parcels: [],
});

/**
 * `GET /parcel/zone` 응답을 관리자 홈 모델로 바꾼다.
 * 그리드가 항상 A~F 6칸이 되도록 서버가 빠뜨린 구역은 빈 묶음으로 채운다.
 *
 * @param receivedAt 응답을 받은 기기 시각(ms)
 */
export function toAdminParcelOverview(
  groups: readonly ParcelZoneGroup[],
  now: Date,
  receivedAt: number,
): AdminParcelOverview {
  const stocks = groups.map((group) => toZoneStock(group, now, receivedAt));
  const byZone = new Map(stocks.map((stock) => [stock.zone, stock]));
  const known = new Set<string | null>([...ZONES, null]);

  const zones = [
    ...ZONES.map((zone) => byZone.get(zone) ?? emptyStock(zone)),
    ...stocks.filter((stock) => !known.has(stock.zone)),
  ];
  const unassigned = byZone.get(null) ?? emptyStock(null);
  const all = [...zones, unassigned];

  const arrivedTime = (parcel: StoredParcel) => parcel.deviceArrivedAt?.getTime() ?? 0;
  const stored = all
    .flatMap((stock) => stock.parcels)
    .sort((a, b) => arrivedTime(b) - arrivedTime(a) || b.id - a.id);

  return {
    zones,
    unassigned,
    stored,
    overdueTop: stored
      .filter((parcel) => parcel.isOverdue)
      .reverse()
      .slice(0, OVERDUE_TOP_COUNT),
    storedCount: all.reduce((sum, stock) => sum + stock.count, 0),
    overdueCount: all.reduce((sum, stock) => sum + stock.overdueCount, 0),
  };
}
