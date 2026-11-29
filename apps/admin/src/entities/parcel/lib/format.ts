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
