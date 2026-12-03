/** 채팅 목록 카드 한 장. 서버 `ChatRoom` 을 화면에 보일 문자열로 바꾼 것. */
export interface ChatRoomSummary {
  id: number;
  partnerName: string;
  /** 학번(`20614`), 학번이 없으면 역할(`선생님`) */
  partnerLabel: string;
  /** 메시지가 없으면 빈 문자열 */
  lastMessage: string;
  /** `방금 전` · `12분 전` · `3시간 전` · `어제` · `07.03`. 메시지가 없으면 `null`. */
  lastMessageAt: string | null;
  unreadCount: number;
}

/** 채팅방 말풍선 하나. `isMine` 은 관리자가 보낸 메시지. */
export interface ChatBubbleMessage {
  id: number;
  content: string;
  isMine: boolean;
  /** 받는 사람이 읽었는지. 내 메시지에만 `1` 로 보여 준다. */
  isRead: boolean;
  /** 보낸 뒤 고친 메시지면 `(수정됨)` 을 붙인다. */
  isEdited: boolean;
  /** 삭제된 메시지면 내용 대신 `삭제된 메시지입니다` 를 보여 준다. */
  isDeleted: boolean;
  /** 기기 로컬 시각 */
  createdAt: Date;
}

/**
 * 말풍선 하나와 묶음 안의 위치. 같은 사람이 같은 날 연달아 보낸 메시지를 한 묶음으로 본다.
 * 묶음 안에서는 간격을 좁히고, 상대 이름·아바타는 첫 말풍선에만 보인다.
 */
export interface ChatBubbleItem {
  message: ChatBubbleMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  /** 같은 사람이 같은 분에 보낸 연속 메시지는 마지막 말풍선에만 시간을 보인다. */
  showTime: boolean;
}
