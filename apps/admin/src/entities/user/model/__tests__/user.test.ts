import { isDriverAdmin } from '../user';

describe('isDriverAdmin', () => {
  it('학생생활안전부(STAFF)만 전체 기능을 쓴다', () => {
    expect(isDriverAdmin({ adminType: 'STAFF' })).toBe(false);
    expect(isDriverAdmin({ adminType: 'DRIVER' })).toBe(true);
  });

  it('유형이 지정되지 않았거나 모르는 유형이면 서버처럼 막는다(SERVER#66)', () => {
    expect(isDriverAdmin({ adminType: null })).toBe(true);
    expect(isDriverAdmin({ adminType: 'SECURITY' })).toBe(true);
  });

  it('adminType 필드가 없는 구버전 응답·예전 세션과 로그인 전은 막지 않는다', () => {
    expect(isDriverAdmin({ adminType: undefined })).toBe(false);
    expect(isDriverAdmin({})).toBe(false);
    expect(isDriverAdmin(null)).toBe(false);
  });
});
