import { formatArrivedFor, formatDeleteIn, formatOverdueFor } from '../format';

describe('formatOverdueFor', () => {
  it('경과 시간을 "N일 HH:MM" 으로 보여준다', () => {
    expect(formatOverdueFor(((3 * 24 + 7) * 60 + 12) * 60 * 1000)).toBe('3일 07:12');
    expect(formatOverdueFor(24 * 60 * 60 * 1000)).toBe('1일 00:00');
  });

  it('초는 버린다', () => {
    expect(formatOverdueFor((61 * 60 + 59) * 1000)).toBe('0일 01:01');
  });

  it('음수는 0 으로 본다', () => {
    expect(formatOverdueFor(-5 * 60 * 1000)).toBe('0일 00:00');
  });
});

describe('formatArrivedFor', () => {
  it('하루 미만은 HH:MM:SS, 하루부터는 N일 HH:MM 으로 보여준다', () => {
    expect(formatArrivedFor(((2 * 60 + 11) * 60 + 48) * 1000)).toBe('02:11:48');
    expect(formatArrivedFor((24 * 60 * 60 - 1) * 1000)).toBe('23:59:59');
    expect(formatArrivedFor(24 * 60 * 60 * 1000)).toBe('1일 00:00');
  });
});

describe('formatDeleteIn', () => {
  it('회수한 날부터 3일째 되는 날까지 남은 날을 날짜 차이로 센다', () => {
    const claimedAt = new Date(2026, 6, 6, 15, 12);
    expect(formatDeleteIn(claimedAt, new Date(2026, 6, 6, 23, 59))).toBe('D-3 삭제');
    expect(formatDeleteIn(claimedAt, new Date(2026, 6, 7, 0, 1))).toBe('D-2 삭제');
    expect(formatDeleteIn(claimedAt, new Date(2026, 6, 9, 9, 0))).toBe('오늘 삭제');
  });
});
