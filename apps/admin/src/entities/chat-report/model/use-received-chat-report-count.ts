import { chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';

import { countReceivedChatReports } from './chat-report';

/** 새 신고를 알려 주는 푸시·알림이 서버에 없어, 채팅 목록을 켜 둔 동안 주기적으로 다시 받는다. */
const REFETCH_INTERVAL_MS = 60_000;

/**
 * 처리 전 채팅 신고 수. 아직 데이터가 없으면(요청 중·실패) undefined.
 * 채팅 신고 화면과 같은 쿼리를 써서 신고를 처리하면 함께 갱신된다. `enabled: false` 면 요청하지 않는다.
 */
export function useReceivedChatReportCount({ enabled = true }: { enabled?: boolean } = {}):
  number | undefined {
  return useQuery({
    ...chatQueries.reports(),
    select: countReceivedChatReports,
    refetchInterval: REFETCH_INTERVAL_MS,
    enabled,
  }).data;
}
