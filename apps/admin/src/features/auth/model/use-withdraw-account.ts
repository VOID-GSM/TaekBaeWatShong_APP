import { ApiError } from '@taekbae/api';
import { useMutation } from '@tanstack/react-query';
import { useCallback } from 'react';

import { withdrawAdmin } from './auth';

export const WITHDRAW_ERROR_MESSAGE = '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요.';

export interface WithdrawAccount {
  /** 탈퇴를 요청한다. 성공하면 true(세션이 정리돼 가드가 로그인 화면으로 보낸다), 실패하면 false 이고 `error` 에 문구. */
  withdraw: () => Promise<boolean>;
  isWithdrawing: boolean;
  error: string | null;
}

/** 설정 화면의 "회원 탈퇴". 탈퇴할 수 없는 사유(마지막 관리자 등)는 서버 문구를 그대로 보여 준다. */
export function useWithdrawAccount(): WithdrawAccount {
  const { mutateAsync, isPending, error } = useMutation<void, Error>({ mutationFn: withdrawAdmin });

  const run = useCallback(async () => {
    try {
      await mutateAsync();
      return true;
    } catch {
      return false;
    }
  }, [mutateAsync]);

  return {
    withdraw: run,
    isWithdrawing: isPending,
    // 서버가 준 사유(409 등)가 있을 때만 그대로, 본문 없는 5xx·스키마 오류는 일반 문구.
    error:
      error === null
        ? null
        : error instanceof ApiError && error.serverMessage
          ? error.serverMessage
          : WITHDRAW_ERROR_MESSAGE,
  };
}
