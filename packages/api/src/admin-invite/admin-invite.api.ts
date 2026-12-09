import {
  type AdminInviteCode,
  type AdminInviteCodeIssueRequest,
  adminInviteCodeSchema,
} from '@taekbae/types';

import { api, parseResponse } from '../client';

/**
 * `POST /admin/invite-codes` — 새 관리자가 처음 등록할 때 쓸 초대 코드를 발급한다 (관리자).
 * 400 은 잘못된 인원·관리자 유형 누락, 403 은 첫 관리자가 아니거나(서버 문구 있음) ADMIN 이 아닌 경우(문구 없음)다.
 */
export async function issueAdminInviteCode(
  request: AdminInviteCodeIssueRequest,
): Promise<AdminInviteCode> {
  const { data } = await api().post('/admin/invite-codes', request);
  return parseResponse(adminInviteCodeSchema, data);
}
