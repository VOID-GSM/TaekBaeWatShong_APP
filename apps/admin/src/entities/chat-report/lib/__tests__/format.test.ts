import { formatChatReportTime, formatChatUser, formatProcessed } from '../format';

const student = { name: '김민준', role: 'STUDENT', studentNumber: '2614', withdrawn: false };

describe('formatChatUser', () => {
  it('학번이나 역할을 붙이고, 탈퇴한 사용자는 이름만 보여 준다', () => {
    expect(formatChatUser(student)).toBe('김민준 · 2614');
    expect(formatChatUser({ ...student, studentNumber: null })).toBe('김민준');
    expect(formatChatUser({ ...student, role: 'TEACHER', studentNumber: null })).toBe(
      '김민준 · 선생님',
    );
    expect(formatChatUser({ ...student, name: '탈퇴한 사용자', withdrawn: true })).toBe(
      '탈퇴한 사용자',
    );
  });
});

describe('시각 표시', () => {
  it('해석할 수 없는 시각은 원문 그대로 보여 준다', () => {
    expect(formatChatReportTime('2026-12-08T10:00:00')).toBe('2026. 12. 08 10:00');
    expect(formatChatReportTime('어제')).toBe('어제');
  });

  it('처리한 관리자와 시각을 보여 주고, 처리 전이면 null', () => {
    expect(formatProcessed({ processedByName: '김택배', processedAt: '2026-12-08T11:00:00' })).toBe(
      '김택배 · 2026. 12. 08 11:00 처리',
    );
    expect(formatProcessed({ processedByName: null, processedAt: null })).toBeNull();
  });
});
