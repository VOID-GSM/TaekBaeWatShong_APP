/** 채팅 목록 카드 한 장. 서버 `ChatRoom` 을 화면에 보일 문자열로 바꾼 것. */
export interface ChatRoomSummary {
  id: number;
  /** 운영 창구(학생생활안전부·VOID)와의 방인지. 아바타를 마스코트로 보여 준다. */
  isStaff: boolean;
  partnerName: string;
  /** 학번(`20614`), 학번이 없으면 역할(`선생님`). 학생생활안전부·탈퇴한 사용자는 빈 문자열. */
  partnerLabel: string;
  /** 메시지가 없으면 빈 문자열 */
  lastMessage: string;
  /** `방금 전` · `12분 전` · `3시간 전` · `어제` · `07.03`. 메시지가 없으면 `null`. */
  lastMessageAt: string | null;
  unreadCount: number;
}

/** 채팅 상대를 화면에 보일 형태(헤더·말풍선 이름). */
export interface PartnerDisplay {
  /** 운영 창구(학생생활안전부·VOID)인지. 차단할 수 없고 아바타는 마스코트다. 탈퇴한 관리자는 false. */
  isStaff: boolean;
  name: string;
  /** 학번 또는 역할. 학생생활안전부·탈퇴한 사용자는 빈 문자열. */
  label: string;
  /** 탈퇴한 사용자 — 대화는 읽을 수 있지만 메시지를 보낼 수 없다. */
  withdrawn: boolean;
  /** 내가 차단한 상대 — 메시지를 보낼 수 없다. 탈퇴한 상대는 false. */
  blocked: boolean;
}
