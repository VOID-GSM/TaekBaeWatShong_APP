import type { ChatPartnerListParams, ChatReportListParams } from '@taekbae/types';

export const chatKeys = {
  all: ['chat'] as const,
  rooms: () => [...chatKeys.all, 'rooms'] as const,
  room: (roomId: number) => [...chatKeys.rooms(), roomId] as const,
  messages: (roomId: number) => [...chatKeys.room(roomId), 'messages'] as const,
  /** 관리자 채팅 신고 목록·상세 공통. 처리하면 이 아래를 모두 무효화한다. */
  allReports: () => [...chatKeys.all, 'reports'] as const,
  reports: (params: ChatReportListParams) => [...chatKeys.allReports(), 'list', params] as const,
  report: (reportId: number) => [...chatKeys.allReports(), 'detail', reportId] as const,
  partners: (params: ChatPartnerListParams) => [...chatKeys.all, 'partners', params] as const,
};
