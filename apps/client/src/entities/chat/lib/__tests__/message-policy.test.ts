import { canDeleteChatMessage, canEditChatMessage } from '../message-policy';

const sentAt = new Date(2026, 6, 6, 15, 0, 0);
const message = (overrides: { isMine?: boolean; isDeleted?: boolean } = {}) => ({
  id: 1,
  content: '안녕하세요',
  isMine: true,
  isRead: true,
  isEdited: false,
  isDeleted: false,
  createdAt: sentAt,
  ...overrides,
});

describe('canDeleteChatMessage', () => {
  it('내 메시지는 보낸 지 5분이 안 됐을 때만 지울 수 있다', () => {
    expect(canDeleteChatMessage(message(), new Date(2026, 6, 6, 15, 4, 59))).toBe(true);
    expect(canDeleteChatMessage(message(), new Date(2026, 6, 6, 15, 5, 0))).toBe(false);
  });

  it('상대 메시지·이미 지운 메시지는 지울 수 없다', () => {
    const now = new Date(2026, 6, 6, 15, 1);
    expect(canDeleteChatMessage(message({ isMine: false }), now)).toBe(false);
    expect(canDeleteChatMessage(message({ isDeleted: true }), now)).toBe(false);
  });
});

describe('canEditChatMessage', () => {
  it('지우지 않은 내 메시지만 고칠 수 있다(시간 제한 없음)', () => {
    expect(canEditChatMessage(message())).toBe(true);
    expect(canEditChatMessage(message({ isMine: false }))).toBe(false);
    expect(canEditChatMessage(message({ isDeleted: true }))).toBe(false);
  });
});
