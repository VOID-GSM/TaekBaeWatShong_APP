import type { AdminInviteCode, AdminInviteCodeIssueRequest } from '@taekbae/types';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import type { ApiError } from '../client';
import { issueAdminInviteCode } from './admin-invite.api';

// 초대 코드 조회 API 가 없어 무효화할 캐시가 없다. 조회가 생기면 adminInviteKeys 를 만들고 여기서 무효화한다.

export function useIssueAdminInviteCodeMutation(): UseMutationResult<
  AdminInviteCode,
  ApiError,
  AdminInviteCodeIssueRequest
> {
  return useMutation<AdminInviteCode, ApiError, AdminInviteCodeIssueRequest>({
    mutationFn: issueAdminInviteCode,
  });
}
