import { formatInviteCodeInput, isInviteCodeComplete, normalizeInviteCode } from '../invite-code';

describe('normalizeInviteCode', () => {
  it.each([
    ['K7Q2M9XA', 'K7Q2M9XA'],
    [' k7q2-m9xa ', 'K7Q2M9XA'],
    ['  K7Q2-M9XA', 'K7Q2M9XA'],
    ['k7q2 m9xa\n', 'K7Q2M9XA'],
    ['택배왔숑 관리자 초대 코드예요: K7Q2-M9XA', 'K7Q2M9XA'],
    ['택배왔숑 관리자 초대 코드: K7Q2-M9XA', 'K7Q2M9XA'],
    ['', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalizeInviteCode(input)).toBe(expected);
  });
});

describe('isInviteCodeComplete', () => {
  it.each([
    ['K7Q2-M9XA', true],
    [' k7q2m9xa ', true],
    ['택배왔숑 관리자 초대 코드예요: K7Q2-M9XA', true],
    ['K7Q2-M9X', false],
    ['K7Q2-M9XAB', false],
    ['', false],
  ])('%j → %s', (input, expected) => {
    expect(isInviteCodeComplete(input)).toBe(expected);
  });
});

describe('formatInviteCodeInput', () => {
  it.each([
    ['', ''],
    ['k7q', 'K7Q'],
    ['k7q2', 'K7Q2'],
    ['k7q2m', 'K7Q2-M'],
    ['K7Q2-M9XA', 'K7Q2-M9XA'],
    ['K7Q2M9XAZZ', 'K7Q2-M9XA'],
    // 하이픈을 지워도 다시 붙는다
    ['K7Q2-', 'K7Q2'],
    ['  k7q2-m9xa', 'K7Q2-M9XA'],
    ['택배왔숑 관리자 초대 코드예요: K7Q2-M9XA', 'K7Q2-M9XA'],
  ])('%j → %j', (input, expected) => {
    expect(formatInviteCodeInput(input)).toBe(expected);
  });
});
