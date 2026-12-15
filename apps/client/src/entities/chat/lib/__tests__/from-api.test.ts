import type { ChatPartner } from '@taekbae/types';

import { isStaffPartner, STAFF_NAME, toChatMessages, toPartnerDisplay } from '../from-api';

describe('toPartnerDisplay', () => {
  const student: ChatPartner = {
    id: 1,
    name: '김민준',
    role: 'STUDENT',
    studentNumber: '20614',
    withdrawn: false,
    blocked: false,
  };

  it('학생은 이름과 학번, 관리자는 학생생활안전부로 보여 준다', () => {
    expect(toPartnerDisplay(student)).toEqual({
      isStaff: false,
      name: '김민준',
      label: '20614',
      withdrawn: false,
      blocked: false,
    });
    expect(toPartnerDisplay({ ...student, role: 'ADMIN', studentNumber: null })).toEqual({
      isStaff: true,
      name: STAFF_NAME,
      label: '',
      withdrawn: false,
      blocked: false,
    });
  });

  it('VOID 계정은 학생생활안전부가 아니라 VOID 로 보여 준다', () => {
    const voidTeam = { ...student, role: 'ADMIN', adminType: 'STAFF', voidTeam: true };
    expect(toPartnerDisplay(voidTeam)).toMatchObject({ isStaff: true, name: 'VOID', label: '' });
    // 학생생활안전부 문의 상대로도 고르지 않는다.
    expect(isStaffPartner(voidTeam)).toBe(false);
  });

  it('학생회 상담방(COUNCIL)의 학생 상대는 학번 대신 학생회 상담 꼬리표를 붙인다', () => {
    expect(toPartnerDisplay({ ...student, studentNumber: null }, 'COUNCIL').label).toBe(
      '학생회 상담',
    );
    // 한쪽이 관리자가 된 학생회 방은 학생생활안전부 방처럼 보인다.
    expect(
      toPartnerDisplay({ ...student, role: 'ADMIN', adminType: 'STAFF' }, 'COUNCIL'),
    ).toMatchObject({ isStaff: true, name: STAFF_NAME, label: '' });
  });

  it('탈퇴한 상대는 서버 이름만 보이고, 관리자였어도 학생생활안전부로 바꾸지 않는다', () => {
    const withdrawn = { ...student, name: '탈퇴한 사용자', withdrawn: true, blocked: false };
    const expected = {
      isStaff: false,
      name: '탈퇴한 사용자',
      label: '',
      withdrawn: true,
      blocked: false,
    };

    expect(toPartnerDisplay(withdrawn)).toEqual(expected);
    expect(toPartnerDisplay({ ...withdrawn, role: 'ADMIN' })).toEqual(expected);
  });
});

describe('isStaffPartner', () => {
  const base: ChatPartner = {
    id: 1,
    name: '김선생',
    role: 'ADMIN',
    adminType: 'STAFF',
    studentNumber: null,
    withdrawn: false,
    blocked: false,
  };

  it('학생생활안전부 관리자만 담당자로 본다 — 택배기사도 ADMIN 이다(#44)', () => {
    expect(isStaffPartner(base)).toBe(true);
    expect(isStaffPartner({ ...base, adminType: 'DRIVER' })).toBe(false);
    expect(isStaffPartner({ ...base, role: 'TEACHER', adminType: null })).toBe(false);
  });

  it('adminType 이 없는 구버전 서버 응답의 관리자는 담당자로 본다', () => {
    expect(isStaffPartner({ ...base, adminType: undefined })).toBe(true);
  });

  it('유형이 지정되지 않은(null) 관리자는 담당자로 보지 않는다 — 서버 기준(SERVER#66)', () => {
    expect(isStaffPartner({ ...base, adminType: null })).toBe(false);
  });

  it('모르는 관리자 유형은 담당자로 보지 않는다', () => {
    expect(isStaffPartner({ ...base, adminType: 'SECURITY' })).toBe(false);
  });
});

describe('toChatMessages', () => {
  it('최신 먼저 온 메시지를 오래된 순으로 뒤집고 서버 시각을 기기 로컬로 읽는다', () => {
    const base = { roomId: 1, senderId: 1, senderName: '관리자', isRead: true };
    expect(
      toChatMessages([
        { ...base, id: 2, content: '네', isMine: true, createdAt: '2026-07-06T15:31:00' },
        { ...base, id: 1, content: '안녕', isMine: false, createdAt: '2026-07-06T15:30:00' },
      ]),
    ).toEqual([
      {
        id: 1,
        content: '안녕',
        isMine: false,
        isRead: true,
        createdAt: new Date(2026, 6, 6, 15, 30),
      },
      { id: 2, content: '네', isMine: true, isRead: true, createdAt: new Date(2026, 6, 6, 15, 31) },
    ]);
  });
});
