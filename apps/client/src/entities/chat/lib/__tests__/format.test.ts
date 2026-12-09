import { formatChatTime } from '../format';

describe('formatChatTime', () => {
  it.each([
    [new Date(2026, 6, 6, 0, 5), '오전 12:05'],
    [new Date(2026, 6, 6, 9, 5), '오전 9:05'],
    [new Date(2026, 6, 6, 12, 0), '오후 12:00'],
    [new Date(2026, 6, 6, 15, 12), '오후 3:12'],
  ])('%s → %s', (date, expected) => {
    expect(formatChatTime(date)).toBe(expected);
  });
});
