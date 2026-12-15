import type { ChatMessage, ChatPartner, ChatRoom } from '@taekbae/types';
import { localDateTimeToDate } from '@taekbae/utils';

import type { ChatBubbleMessage } from '../model/chat-message';
import type { ChatRoomSummary, PartnerDisplay } from '../model/chat-room';
import { formatRelativeTime } from './format';

/** 학생생활안전부 관리자는 개인 이름 대신 부서 이름으로 보여 준다(시안 C11). */
export const STAFF_NAME = '학생생활안전부';
/** 서비스 개발팀(VOID) 계정의 화면 이름. */
export const VOID_TEAM_NAME = 'VOID';

/**
 * 학생생활안전부 관리자인지(`ADMIN` + `adminType` STAFF). 택배기사(`adminType` DRIVER)도 `ADMIN` 이라 유형으로 가른다.
 * `adminType` 필드가 없는(`undefined`) 응답은 관리자 유형이 생기기 전(SERVER#66 이전) 서버라 예전처럼 관리자를 담당자로 본다.
 * VOID 팀 계정(`voidTeam`)도 `ADMIN`·`STAFF` 지만 학생생활안전부가 아니다.
 * `null` 은 유형이 지정되지 않은 관리자라 서버처럼 담당자로 보지 않는다.
 */
export function isStaffPartner(partner: ChatPartner): boolean {
  if (partner.role !== 'ADMIN' || partner.voidTeam) return false;
  return partner.adminType === 'STAFF' || partner.adminType === undefined;
}

/** 모르는 역할(서버에 새로 추가된 값)은 라벨 없이 이름만 보여 준다. */
const ROLE_LABEL: Partial<Record<string, string>> = {
  STUDENT: '학생',
  TEACHER: '선생님',
  ADMIN: '',
};

/** 서버 `LocalDateTime` 을 기기 로컬 시각으로 읽는다. 스키마가 형식을 보장하므로 실패 시 Date 파서에 맡긴다. */
function toDate(value: string): Date {
  return localDateTimeToDate(value) ?? new Date(value);
}

/** 학생회 상담방(챗봇에서 학생회로 연결된 방)의 상대 꼬리표. 서로의 학번은 서버가 가린다. */
export const COUNCIL_ROOM_LABEL = '학생회 상담';

/**
 * 채팅 상대를 화면에 보일 이름·꼬리표로 바꾼다.
 * `roomType` 이 COUNCIL 이면 학번 대신 `학생회 상담` 꼬리표를 붙인다 — 한쪽이 관리자가 된 방은 관리자 규칙을 따른다.
 */
export function toPartnerDisplay(partner: ChatPartner, roomType?: string): PartnerDisplay {
  // 탈퇴한 상대는 서버가 준 이름("탈퇴한 사용자")만 보인다 — 관리자였어도 부서 이름으로 바꾸지 않는다.
  if (partner.withdrawn) {
    return { isStaff: false, name: partner.name, label: '', withdrawn: true, blocked: false };
  }
  if (partner.voidTeam || isStaffPartner(partner)) {
    return {
      isStaff: true,
      name: partner.voidTeam ? VOID_TEAM_NAME : STAFF_NAME,
      label: '',
      withdrawn: false,
      blocked: partner.blocked,
    };
  }
  return {
    isStaff: false,
    name: partner.name,
    label:
      roomType === 'COUNCIL'
        ? COUNCIL_ROOM_LABEL
        : partner.studentNumber || (ROLE_LABEL[partner.role] ?? ''),
    withdrawn: false,
    blocked: partner.blocked,
  };
}

export function toChatRoomSummary(room: ChatRoom, now: Date = new Date()): ChatRoomSummary {
  const partner = toPartnerDisplay(room.partner, room.type);
  return {
    id: room.id,
    isStaff: partner.isStaff,
    partnerName: partner.name,
    partnerLabel: partner.label,
    lastMessage: room.lastMessage ?? '',
    lastMessageAt: room.lastMessageAt ? formatRelativeTime(toDate(room.lastMessageAt), now) : null,
    unreadCount: room.unreadCount,
  };
}

/** 서버 메시지(최신 먼저)를 말풍선 목록(오래된 것 → 최신)으로 바꾼다. 시각은 서버 `LocalDateTime` 을 기기 로컬로 읽는다. */
export function toChatMessages(messages: readonly ChatMessage[]): ChatBubbleMessage[] {
  return messages
    .map((message) => ({
      id: message.id,
      content: message.content,
      isMine: message.isMine,
      isRead: message.isRead,
      createdAt: toDate(message.createdAt),
    }))
    .reverse();
}
