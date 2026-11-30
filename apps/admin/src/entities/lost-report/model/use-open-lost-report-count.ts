import { type ApiError, reportQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';

import { countOpenLostReports } from './lost-report';

export interface UseOpenLostReportCountResult {
  /** 처리 전(`new`) 분실 신고 수. 아직 데이터가 없으면(요청 중·실패) undefined. */
  count: number | undefined;
  error: ApiError | null;
  refetch: () => Promise<unknown>;
}

/** 처리 전 분실 신고 수. 신고 탭과 같은 쿼리(`GET /report`)를 써서 한쪽에서 새로고침하면 함께 갱신된다. */
export function useOpenLostReportCount(): UseOpenLostReportCountResult {
  const { data, error, refetch } = useQuery({
    ...reportQueries.adminList(),
    select: countOpenLostReports,
  });
  // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
  return { count: data, error: error as ApiError | null, refetch };
}
