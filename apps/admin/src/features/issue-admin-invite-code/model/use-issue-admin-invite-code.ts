import { useIssueAdminInviteCodeMutation } from '@taekbae/api';
import type { AdminInviteCode, AdminType } from '@taekbae/types';
import { useRef, useState } from 'react';

import { INVITE_MAX_USES_MAX, INVITE_MAX_USES_MIN } from './invite-code-format';

/** 서버 문구 없는 403 — ADMIN 이 아닌 토큰(권한이 바뀐 경우 등) */
const FORBIDDEN_MESSAGE = '관리자 권한이 없어요. 다시 로그인해 주세요.';

export interface UseIssueAdminInviteCodeResult {
  /**
   * 이 코드로 등록할 관리자 유형(서버 필수값). 잘못 고르면 택배기사가 택배·신고·채팅 관리 권한을 갖게 되므로
   * 기본값 없이 직접 고르게 한다 — 고르기 전에는 `null` 이고 발급할 수 없다.
   */
  adminType: AdminType | null;
  setAdminType: (value: AdminType) => void;
  /** 최대 사용 인원. 기본 1명 */
  maxUses: number;
  /** 1~20 으로 맞춰 넣는다 */
  setMaxUses: (value: number) => void;
  /** 관리자 유형을 골라 발급할 수 있는지 */
  canIssue: boolean;
  /** 초대 코드를 발급한다. 관리자 유형을 고르지 않았으면 아무것도 하지 않는다. 성공하면 `inviteCode` 를 바꾸고, 실패하면 이전 결과를 그대로 둔다. */
  issue: () => void;
  /** 마지막으로 발급한 코드. 코드 원문은 발급 응답에서만 볼 수 있어 화면 상태에만 두고 저장하지 않는다. */
  inviteCode: AdminInviteCode | null;
  errorMessage: string | null;
  isPending: boolean;
}

function clampMaxUses(value: number): number {
  if (!Number.isFinite(value)) return INVITE_MAX_USES_MIN;
  return Math.min(INVITE_MAX_USES_MAX, Math.max(INVITE_MAX_USES_MIN, Math.round(value)));
}

export function useIssueAdminInviteCode(): UseIssueAdminInviteCodeResult {
  const [adminType, setAdminType] = useState<AdminType | null>(null);
  const [maxUses, setMaxUsesState] = useState(INVITE_MAX_USES_MIN);
  const [inviteCode, setInviteCode] = useState<AdminInviteCode | null>(null);
  const mutation = useIssueAdminInviteCodeMutation();
  const { error } = mutation;
  // isPending 은 다음 렌더에야 반영돼, 빠르게 두 번 누르면 코드가 두 개 발급되고 하나는 다시 볼 수 없게 된다.
  const isIssuingRef = useRef(false);

  const issue = () => {
    if (adminType === null || isIssuingRef.current) return;
    isIssuingRef.current = true;
    mutation.mutate(
      { adminType, maxUses },
      {
        onSuccess: setInviteCode,
        onSettled: () => {
          isIssuingRef.current = false;
        },
      },
    );
  };

  const errorMessage = error
    ? (error.serverMessage ?? (error.status === 403 ? FORBIDDEN_MESSAGE : error.message))
    : null;

  return {
    adminType,
    setAdminType,
    canIssue: adminType !== null,
    maxUses,
    setMaxUses: (value) => setMaxUsesState(clampMaxUses(value)),
    issue,
    inviteCode,
    errorMessage,
    isPending: mutation.isPending,
  };
}
