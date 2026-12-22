import { adminRoleLabel, canIssueAdminInviteCode, isStaffAdmin, isVoidTeamAdmin } from '../user';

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

describe('isVoidTeamAdmin · canIssueAdminInviteCode · adminRoleLabel', () => {
  it('서버가 voidTeam: true 를 보낼 때만 VOID 팀 계정으로 본다', () => {
    expect(isVoidTeamAdmin({ voidTeam: true })).toBe(true);
    expect(isVoidTeamAdmin({ voidTeam: false })).toBe(false);
    // 구버전 서버·예전 세션
    expect(isVoidTeamAdmin({})).toBe(false);
    expect(isVoidTeamAdmin(null)).toBe(false);
  });

  it('발급 가능 여부를 모르면(구버전) 발급할 수 있다고 보고, false 일 때만 막는다', () => {
    expect(canIssueAdminInviteCode({ canIssueAdminInviteCode: true })).toBe(true);
    expect(canIssueAdminInviteCode({})).toBe(true);
    expect(canIssueAdminInviteCode({ canIssueAdminInviteCode: false })).toBe(false);
  });

  it('VOID 팀 계정은 "VOID 팀", 그 밖에는 "학생생활안전부"로 보여 준다', () => {
    expect(adminRoleLabel({ voidTeam: true })).toBe('VOID 팀');
    expect(adminRoleLabel({})).toBe('학생생활안전부');
  });
});
