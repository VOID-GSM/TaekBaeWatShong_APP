import { formatElapsed } from '@taekbae/utils';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * 도착 후 지난 시간을 `3일 07:12` 형식으로. 음수(기기 시계가 서버보다 느린 경우)는 0 으로 본다.
 * 사용자 앱의 방치 시간 표시(client `formatOverdueFor`)와 같은 형식이다 — 앱끼리는 import 할 수 없어 따로 둔다.
 */
export function formatOverdueFor(ms: number): string {
  const total = Math.max(0, ms);
  const days = Math.floor(total / DAY_MS);
  const hours = Math.floor((total % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((total % HOUR_MS) / MINUTE_MS);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${days}일 ${pad(hours)}:${pad(minutes)}`;
}

/** 도착 후 지난 시간 — 하루 미만은 `02:11:48`, 그 뒤로는 `3일 07:12`. */
export function formatArrivedFor(ms: number): string {
  return ms < DAY_MS ? formatElapsed(ms) : formatOverdueFor(ms);
}

/** 가져간 택배를 목록에 남겨 두는 날 수 (서버 `GET /parcel?status=CLAIMED` 와 같은 3일). */
const CLAIMED_KEEP_DAYS = 3;

/** 가져간 택배가 목록에서 사라질 때까지 남은 날 — `D-2 삭제`. 날짜 차이로 세고, 당일이면 `오늘 삭제`. */
export function formatDeleteIn(claimedAt: Date, now: Date): string {
  const deleteDay = new Date(
    claimedAt.getFullYear(),
    claimedAt.getMonth(),
    claimedAt.getDate() + CLAIMED_KEEP_DAYS,
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((deleteDay.getTime() - today.getTime()) / DAY_MS);
  return days > 0 ? `D-${days} 삭제` : '오늘 삭제';
}
