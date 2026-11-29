import { countOpenLostReports } from '../lost-report';

describe('countOpenLostReports', () => {
  it('채팅을 시작하지 않았고 처리 완료가 아닌 신고만 센다', () => {
    expect(
      countOpenLostReports([
        { progress: 'RECEIVED', chatRoomId: null },
        { progress: 'IN_PROGRESS', chatRoomId: undefined },
        { progress: 'IN_PROGRESS', chatRoomId: 7 },
        { progress: 'DONE', chatRoomId: null },
      ]),
    ).toBe(2);
  });

  it('신고가 없으면 0', () => {
    expect(countOpenLostReports([])).toBe(0);
  });
});
