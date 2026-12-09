import type { ChatRoom, Report, ReportCreateRequest } from '@taekbae/types';
import {
  queryOptions,
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import { chatKeys } from '../chat/chat.keys';
import type { ApiError } from '../client';
import { parcelKeys } from '../parcel/parcel.keys';
import { createReport, fetchAllReports, startReportChat } from './report.api';
import { reportKeys } from './report.keys';

export const reportQueries = {
  /** 관리자 분실 신고 목록 */
  adminList: () => queryOptions({ queryKey: reportKeys.adminList(), queryFn: fetchAllReports }),
};

export function useCreateReportMutation(): UseMutationResult<
  Report,
  ApiError,
  ReportCreateRequest
> {
  const queryClient = useQueryClient();
  return useMutation<Report, ApiError, ReportCreateRequest>({
    mutationFn: createReport,
    // 재조회를 기다리지 않는다 — 기다리면 제출 버튼이 목록 재조회가 끝날 때까지 로딩으로 남는다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: parcelKeys.all });
      void queryClient.invalidateQueries({ queryKey: reportKeys.all });
    },
  });
}

/** 분실 신고에서 신고자와의 채팅을 시작한다(이미 있으면 그 방). vars 는 reportId. */
export function useStartReportChatMutation(): UseMutationResult<ChatRoom, ApiError, number> {
  const queryClient = useQueryClient();
  return useMutation<ChatRoom, ApiError, number>({
    mutationFn: startReportChat,
    // 신고의 chatRoomId 와 방 목록이 바뀐다. 재조회를 기다리지 않는다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
      void queryClient.invalidateQueries({ queryKey: reportKeys.all });
    },
  });
}
