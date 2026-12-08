import { reportQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';

import { countOpenLostReports } from './lost-report';

/**
 * 처리 전(`new`) 분실 신고 수. 아직 데이터가 없으면(요청 중·실패) undefined.
 * 신고 탭과 같은 쿼리(`GET /report`)를 써서 한쪽에서 새로고침하면 함께 갱신된다.
 * 신고 관리 권한이 없는 계정(택배기사)은 `enabled: false` 로 요청하지 않는다.
 */
export function useOpenLostReportCount({ enabled = true }: { enabled?: boolean } = {}):
  number | undefined {
  return useQuery({ ...reportQueries.adminList(), select: countOpenLostReports, enabled }).data;
}
