import { isStaffAdmin } from '../user';

describe('isStaffAdmin', () => {
  it('학생생활안전부(STAFF)만 학생생활안전부 관리자다', () => {
    expect(isStaffAdmin({ adminType: 'STAFF' })).toBe(true);
    expect(isStaffAdmin({ adminType: 'DRIVER' })).toBe(false);
  });

  it('유형이 지정되지 않았거나 모르는 유형이면 서버처럼 학생생활안전부로 보지 않는다(SERVER#66)', () => {
    expect(isStaffAdmin({ adminType: null })).toBe(false);
    expect(isStaffAdmin({ adminType: 'SECURITY' })).toBe(false);
  });

  it('adminType 필드가 없는 구버전 응답·예전 세션과 로그인 전은 학생생활안전부로 본다', () => {
    expect(isStaffAdmin({ adminType: undefined })).toBe(true);
    expect(isStaffAdmin({})).toBe(true);
    expect(isStaffAdmin(null)).toBe(true);
  });
});
