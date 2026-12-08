import { ApiError, chatQueries } from '@taekbae/api';
import type { ChatPartner, ChatRoom } from '@taekbae/types';
import type { QueryClient } from '@tanstack/react-query';

import { isStaffPartner } from '@/entities/chat';

export const NO_STAFF_MESSAGE = '지금은 채팅할 수 있는 담당자가 없어요.';

/** 담당자(학생생활안전부 관리자)를 찾을 때 한 번에 받는 상대 수와 최대 페이지 수(무한 반복 방지). */
const PARTNER_PAGE_SIZE = 50;
const MAX_PARTNER_PAGES = 20;

/**
 * 채팅할 수 있는 담당자(학생생활안전부). 택배기사도 `ADMIN` 이라 관리자 유형으로 가른다(#44).
 * 탈퇴한 관리자와의 방은 남아 있어도 메시지를 보낼 수 없어(서버 403) 고르지 않는다.
 */
export function isAvailableStaff(partner: ChatPartner): boolean {
  return isStaffPartner(partner) && !partner.withdrawn;
}

export interface FindOrCreateStaffRoomOptions {
  queryClient: QueryClient;
  createRoom: (partnerId: number) => Promise<ChatRoom>;
  /** 이미 아는 담당자 방. 없으면 캐시된 채팅 목록에서 찾고, 그래도 없으면 담당자를 찾아 방을 만든다. */
  staffRoomId?: number;
}

/**
 * 학생생활안전부 관리자와의 채팅방 id 를 돌려준다. 방이 없으면 만든다.
 * 채팅할 관리자가 없으면 `NO_STAFF_MESSAGE` 로, 요청이 실패하면 `ApiError` 로 실패한다.
 */
export async function findOrCreateStaffRoom({
  queryClient,
  createRoom,
  staffRoomId,
}: FindOrCreateStaffRoomOptions): Promise<number> {
  if (staffRoomId !== undefined) return staffRoomId;

  const cachedRoomId = queryClient
    .getQueryData(chatQueries.rooms().queryKey)
    ?.rooms.find((room) => isAvailableStaff(room.partner))?.id;
  if (cachedRoomId !== undefined) return cachedRoomId;

  // 상대 목록은 이름순이라 선생님이 많으면 담당자가 첫 페이지에 없을 수 있다 — 찾을 때까지 넘긴다.
  // 담당자 계정이 여럿이면 이름순 첫 번째와 연결한다(학생생활안전부 공용 창구).
  let staff: ChatPartner | undefined;
  for (let page = 0; page < MAX_PARTNER_PAGES && !staff; page += 1) {
    const { partners, hasNext } = await queryClient.fetchQuery(
      chatQueries.partners({ page, size: PARTNER_PAGE_SIZE }),
    );
    staff = partners.find(isAvailableStaff);
    if (!hasNext) break;
  }
  if (!staff) throw new ApiError(NO_STAFF_MESSAGE);
  // 이미 방이 있으면 서버가 기존 방을 돌려준다.
  return (await createRoom(staff.id)).id;
}
