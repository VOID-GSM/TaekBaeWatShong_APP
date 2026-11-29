import { formatOverdueFor } from '../format';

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
