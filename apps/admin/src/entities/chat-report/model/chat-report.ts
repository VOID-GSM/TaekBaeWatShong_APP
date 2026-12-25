import type { ChatReport, ChatReportStatus } from '@taekbae/types';
import { localDateTimeToDate } from '@taekbae/utils';

export type { ChatReport, ChatReportStatus } from '@taekbae/types';

/** 채팅 신고 화면의 상태별 보기. */
export const CHAT_REPORT_TABS: readonly { value: ChatReportStatus; label: string }[] = [
  { value: 'RECEIVED', label: '처리 전' },
  { value: 'RESOLVED', label: '처리 완료' },
  { value: 'REJECTED', label: '기각' },
];

/** 신고를 검토하기로 약속한 시간 — 이용약관 제7조. */
const REVIEW_DEADLINE_MS = 24 * 60 * 60 * 1000;

/** 아직 처리하지 않았는데 접수한 지 24시간이 지났는지. 시각을 해석할 수 없으면 false. */
export function isChatReportOverdue(
  { status, createdAt }: Pick<ChatReport, 'status' | 'createdAt'>,
  now: Date,
): boolean {
  if (status !== 'RECEIVED') return false;
  const receivedAt = localDateTimeToDate(createdAt);
  return receivedAt !== null && now.getTime() - receivedAt.getTime() >= REVIEW_DEADLINE_MS;
}

export function countReceivedChatReports(reports: readonly ChatReport[]): number {
  return reports.filter((report) => report.status === 'RECEIVED').length;
}
