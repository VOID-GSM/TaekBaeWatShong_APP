import { useReportChatMessageMutation } from '@taekbae/api';
import type { ChatMessageReportReason } from '@taekbae/types';
import { useCallback, useState } from 'react';

export interface ReportNotice {
  tone: 'success' | 'error';
  message: string;
}

export const REPORT_SUCCESS_MESSAGE = '신고가 접수됐어요. 운영자가 확인한 뒤 조치할게요.';

export interface UseReportChatMessageResult {
  /** 사유를 고르는 중인 메시지. 없으면 null(시트 닫힘). */
  targetId: number | null;
  /** 메시지를 길게 눌렀을 때 — 사유 선택 시트를 연다. */
  open: (messageId: number) => void;
  close: () => void;
  /** 고른 사유로 `targetId` 메시지를 신고한다. 결과는 `notice` 로 알린다. */
  report: (reason: ChatMessageReportReason) => void;
  isReporting: boolean;
  /** 마지막 신고 결과 문구. 다음 신고를 열면 지운다. */
  notice: ReportNotice | null;
}

/** 상대 메시지 신고(길게 누르기 → 사유 선택 → 접수). */
export function useReportChatMessage(): UseReportChatMessageResult {
  const [targetId, setTargetId] = useState<number | null>(null);
  const [notice, setNotice] = useState<ReportNotice | null>(null);
  const { mutate, isPending } = useReportChatMessageMutation();

  const open = useCallback(
    (messageId: number) => {
      // 앞 신고가 끝나기 전에는 새로 열지 않는다(결과 문구가 엇갈리지 않게).
      if (isPending) return;
      setNotice(null);
      setTargetId(messageId);
    },
    [isPending],
  );
  const close = useCallback(() => setTargetId(null), []);

  const report = useCallback(
    (reason: ChatMessageReportReason) => {
      if (targetId === null) return;
      mutate(
        { messageId: targetId, reason },
        {
          onSuccess: () => setNotice({ tone: 'success', message: REPORT_SUCCESS_MESSAGE }),
          onError: (error) =>
            setNotice({ tone: 'error', message: `신고하지 못했어요. ${error.message}`.trim() }),
        },
      );
    },
    [targetId, mutate],
  );

  return { targetId, open, close, report, isReporting: isPending, notice };
}
