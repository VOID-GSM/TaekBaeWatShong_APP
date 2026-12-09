import {
  formatInviteCodeInput,
  hasExcludedInviteCodeChars,
  isInviteCodeComplete,
  normalizeInviteCode,
} from '../invite-code';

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
    // 서버는 0·O·1·I 를 코드에 쓰지 않는다
    ['K7Q2-M9X0', false],
    ['K7Q2-M9XO', false],
    ['K7Q2-M9X1', false],
    ['K7Q2-M9XI', false],
    ['k7q2-m9xo', false],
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

describe('hasExcludedInviteCodeChars', () => {
  it.each([
    ['K7Q2-M9XA', false],
    ['', false],
    ['K7Q0', true],
    ['k7qo', true],
    ['K7Q1', true],
    ['k7qi', true],
    // 정규화 후 판단한다 — 공유 메시지의 한글은 영향이 없다
    ['택배왔숑 관리자 초대 코드예요: K7Q2-M9XA', false],
  ])('%j → %s', (input, expected) => {
    expect(hasExcludedInviteCodeChars(input)).toBe(expected);
  });
});
