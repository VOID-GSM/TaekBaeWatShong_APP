import { useProcessChatReportMutation } from '@taekbae/api';
import type { ChatReportProcessRequest } from '@taekbae/types';
import { useCallback, useRef, useState } from 'react';

import { confirmAsync, type ConfirmOptions } from '@/shared/lib';

/** hide: 메시지를 숨기고 처리 완료, resolve: 숨기지 않고 처리 완료, reject: 기각 */
export type ChatReportAction = 'hide' | 'resolve' | 'reject';

const REQUEST: Record<ChatReportAction, ChatReportProcessRequest> = {
  hide: { status: 'RESOLVED', hideMessage: true },
  resolve: { status: 'RESOLVED', hideMessage: false },
  reject: { status: 'REJECTED', hideMessage: false },
};

const CONFIRM: Record<ChatReportAction, ConfirmOptions> = {
  hide: {
    title: '메시지를 숨기고 처리할까요?',
    message:
      '두 사람에게 "관리자에 의해 가려진 메시지입니다."로 보여요. 숨긴 메시지는 되돌릴 수 없어요.',
    confirmLabel: '숨기고 완료',
    destructive: true,
  },
  resolve: {
    title: '처리 완료로 바꿀까요?',
    message: '신고된 메시지는 숨기지 않고 그대로 둬요.',
    confirmLabel: '처리 완료',
  },
  reject: {
    title: '이 신고를 기각할까요?',
    message: '문제가 없는 메시지로 보고 신고를 끝내요.',
    confirmLabel: '기각',
  },
};

export interface UseProcessChatReportResult {
  /** 확인창을 띄운 뒤 신고를 처리한다. */
  process: (reportId: number, action: ChatReportAction) => Promise<void>;
  /** 처리 중인 신고. 그동안 다른 신고도 처리하지 못하게 막는다. */
  processingId: number | null;
  /** 마지막 실패 문구. 다시 시도하면 지운다. */
  error: string | null;
}

/** 채팅 신고 처리 완료·기각. 결과는 신고 목록을 다시 받아 반영한다. */
export function useProcessChatReport(): UseProcessChatReportResult {
  const { mutateAsync } = useProcessChatReportMutation();
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 확인창이 떠 있는 동안 다른 버튼을 눌러도 두 번 처리하지 않게 막는다.
  const isBusy = useRef(false);

  const process = useCallback(
    async (reportId: number, action: ChatReportAction) => {
      if (isBusy.current) return;
      isBusy.current = true;
      try {
        if (!(await confirmAsync(CONFIRM[action]))) return;
        setError(null);
        setProcessingId(reportId);
        await mutateAsync({ reportId, ...REQUEST[action] });
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : '';
        setError(`신고를 처리하지 못했어요. ${reason}`.trim());
      } finally {
        isBusy.current = false;
        setProcessingId(null);
      }
    },
    [mutateAsync],
  );

  return { process, processingId, error };
}
