import { buildInviteShareMessage, formatInviteExpiresAt } from '../invite-code-format';

describe('formatInviteExpiresAt', () => {
  it.each([
    ['2026-11-27T12:00:00', '11월 27일 오후 12:00'],
    ['2026-11-27T12:00', '11월 27일 오후 12:00'],
    ['2026-01-05T00:07:00', '1월 5일 오전 12:07'],
    ['2026-03-09T09:30:00.123', '3월 9일 오전 9:30'],
    ['2026-12-31T23:59:59', '12월 31일 오후 11:59'],
    ['2026-07-01T13:05:00', '7월 1일 오후 1:05'],
  ])('%j → %j', (input, expected) => {
    expect(formatInviteExpiresAt(input)).toBe(expected);
  });

  it.each(['', '내일', '2026-11-27', '2026-13-27T12:00:00', '2026-11-27T25:00:00'])(
    '형식이 다른 %j 는 원문을 돌려준다',
    (input) => {
      expect(formatInviteExpiresAt(input)).toBe(input);
    },
  );
});

describe('buildInviteShareMessage', () => {
  it('코드를 담은 한 줄 메시지를 만든다', () => {
    expect(buildInviteShareMessage('K7Q2-M9XA')).toBe('택배왔숑 관리자 초대 코드예요: K7Q2-M9XA');
  });

  // 받은 사람이 메시지를 통째로 붙여넣으면 초대 코드 입력이 영문·숫자만 남긴다 (features/auth normalizeInviteCode).
  it('코드 외에는 영문·숫자를 넣지 않는다', () => {
    expect(buildInviteShareMessage('K7Q2-M9XA').replace(/[^A-Za-z0-9]/g, '')).toBe('K7Q2M9XA');
  });
});
