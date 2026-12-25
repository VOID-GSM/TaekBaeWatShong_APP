import { isChatReportOverdue } from '../chat-report';

describe('isChatReportOverdue', () => {
  const now = new Date(2026, 11, 9, 10, 0);

  it('처리 전 신고가 접수된 지 24시간이 되면 true', () => {
    expect(isChatReportOverdue({ status: 'RECEIVED', createdAt: '2026-12-08T10:00:00' }, now)).toBe(
      true,
    );
    expect(isChatReportOverdue({ status: 'RECEIVED', createdAt: '2026-12-08T10:01:00' }, now)).toBe(
      false,
    );
  });

  it('처리했거나 시각을 해석할 수 없으면 false', () => {
    expect(isChatReportOverdue({ status: 'RESOLVED', createdAt: '2026-12-01T10:00:00' }, now)).toBe(
      false,
    );
    expect(isChatReportOverdue({ status: 'RECEIVED', createdAt: '어제' }, now)).toBe(false);
  });
});
