import { type ApiError, useStartReportChatMutation } from '@taekbae/api';
import { useMutation } from '@tanstack/react-query';

import type { LostReport } from '@/entities/lost-report';

export interface UseStartReportChatResult {
  /** 신고자와의 채팅방을 열거나 만들고 roomId 를 돌려준다. 실패하면 `ApiError` 를 던진다. */
  start: (report: LostReport) => Promise<number>;
  isPending: boolean;
  error: ApiError | null;
}

/**
 * 분실 신고에서 신고자와의 1:1 채팅을 시작한다.
 * 신고에 `chatRoomId` 가 있으면 그 방을, 없으면 `POST /report/{id}/chat` 으로 신고와 연결된 방을 연다.
 * 다른 관리자가 먼저 시작한 신고(409)는 서버 문구가 `error.message` 로 그대로 나온다.
 */
export function useStartReportChat(): UseStartReportChatResult {
  const { mutateAsync: startReportChat } = useStartReportChatMutation();

  const mutation = useMutation<number, ApiError, LostReport>({
    mutationFn: async (report) => {
      if (report.chatRoomId != null) return report.chatRoomId;
      return (await startReportChat(report.id)).id;
    },
  });

  return { start: mutation.mutateAsync, isPending: mutation.isPending, error: mutation.error };
}
