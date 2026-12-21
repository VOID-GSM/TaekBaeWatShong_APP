import { useIssueAdminInviteCodeMutation } from '@taekbae/api';
import type { AdminInviteCode, AdminType } from '@taekbae/types';
import { useRef, useState } from 'react';

import { INVITE_MAX_USES_MAX, INVITE_MAX_USES_MIN } from './invite-code-format';

/** 서버 문구 없는 403 — ADMIN 이 아닌 토큰(권한이 바뀐 경우 등) */
const FORBIDDEN_MESSAGE = '관리자 권한이 없어요. 다시 로그인해 주세요.';

/**
 * 초대 코드로 등록할 관리자 유형(서버 필수값). 관리자 앱은 학생생활안전부만 쓰므로 항상 STAFF 로 발급한다.
 * 택배기사(DRIVER) 계정은 더 만들지 않는다.
 */
const INVITE_ADMIN_TYPE: AdminType = 'STAFF';

export interface UseIssueAdminInviteCodeResult {
  /** 최대 사용 인원. 기본 1명 */
  maxUses: number;
  /** 1~20 으로 맞춰 넣는다 */
  setMaxUses: (value: number) => void;
  /** 초대 코드를 발급한다. 성공하면 `inviteCode` 를 바꾸고, 실패하면 이전 결과를 그대로 둔다. */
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
  const [maxUses, setMaxUsesState] = useState(INVITE_MAX_USES_MIN);
  const [inviteCode, setInviteCode] = useState<AdminInviteCode | null>(null);
  const mutation = useIssueAdminInviteCodeMutation();
  const { error } = mutation;
  // isPending 은 다음 렌더에야 반영돼, 빠르게 두 번 누르면 코드가 두 개 발급되고 하나는 다시 볼 수 없게 된다.
  const isIssuingRef = useRef(false);

  const issue = () => {
    if (isIssuingRef.current) return;
    isIssuingRef.current = true;
    mutation.mutate(
      { adminType: INVITE_ADMIN_TYPE, maxUses },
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
    maxUses,
    setMaxUses: (value) => setMaxUsesState(clampMaxUses(value)),
    issue,
    inviteCode,
    errorMessage,
    isPending: mutation.isPending,
  };
}
