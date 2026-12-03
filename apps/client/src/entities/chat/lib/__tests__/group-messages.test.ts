import { toChatBubbleItems } from '../group-messages';

const message = (id: number, isMine: boolean, createdAt: Date) => ({
  id,
  content: `m${id}`,
  isMine,
  isRead: true,
  isEdited: false,
  isDeleted: false,
  createdAt,
});

const positions = (items: ReturnType<typeof toChatBubbleItems>) =>
  items.map(({ message: { id }, isFirstInGroup, isLastInGroup, showTime }) => ({
    id,
    isFirstInGroup,
    isLastInGroup,
    showTime,
  }));

describe('toChatBubbleItems', () => {
  it('같은 사람의 연속 메시지를 묶고, 같은 분 메시지는 마지막에만 시간을 보인다', () => {
    const items = toChatBubbleItems([
      message(1, false, new Date(2026, 6, 6, 15, 12, 0)),
      message(2, false, new Date(2026, 6, 6, 15, 12, 40)),
      message(3, false, new Date(2026, 6, 6, 15, 13, 0)),
      message(4, true, new Date(2026, 6, 6, 15, 13, 10)),
    ]);
    expect(positions(items)).toEqual([
      { id: 1, isFirstInGroup: true, isLastInGroup: false, showTime: false },
      { id: 2, isFirstInGroup: false, isLastInGroup: false, showTime: true },
      { id: 3, isFirstInGroup: false, isLastInGroup: true, showTime: true },
      { id: 4, isFirstInGroup: true, isLastInGroup: true, showTime: true },
    ]);
  });

  it('보낸 사람이 같아도 날짜가 바뀌면 묶음을 끊는다', () => {
    const items = toChatBubbleItems([
      message(1, true, new Date(2026, 6, 6, 23, 59)),
      message(2, true, new Date(2026, 6, 7, 0, 0)),
    ]);
    expect(positions(items)).toEqual([
      { id: 1, isFirstInGroup: true, isLastInGroup: true, showTime: true },
      { id: 2, isFirstInGroup: true, isLastInGroup: true, showTime: true },
    ]);
  });

  it('메시지가 없으면 빈 배열', () => {
    expect(toChatBubbleItems([])).toEqual([]);
  });
});
