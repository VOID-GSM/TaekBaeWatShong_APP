import { useReportChatMessageMutation } from '@taekbae/api';
import type { ChatMessageReportReason } from '@taekbae/types';
import { useCallback, useEffect, useState } from 'react';

export interface ReportNotice {
  tone: 'success' | 'error';
  message: string;
}

export const REPORT_SUCCESS_MESSAGE = '신고가 접수됐어요. 운영자가 확인한 뒤 조치할게요.';

/** 성공 문구를 보여 주는 시간(ms). 실패 문구는 다시 시도할 때까지 남긴다. */
export const REPORT_SUCCESS_NOTICE_DURATION = 3_000;

export interface UseReportChatMessageResult {
  /** 사유 선택 시트가 열려 있는지 */
  isOpen: boolean;
  /**
   * 마지막으로 연 메시지. 시트를 닫아도 지우지 않는다 — 시트가 닫힌 뒤(iOS onDismiss) 사유를 넘겨도
   * 신고할 메시지가 남아 있게.
   */
  targetId: number | null;
  /** 메시지를 길게 눌렀을 때 — 사유 선택 시트를 연다. */
  open: (messageId: number) => void;
  close: () => void;
  /** 메시지를 고른 사유로 신고한다. 결과는 `notice` 로 알린다. */
  report: (messageId: number, reason: ChatMessageReportReason) => void;
  isReporting: boolean;
  /** 마지막 신고 결과 문구. 성공 문구는 잠시 뒤, 실패 문구는 다음 신고를 열 때 지운다. */
  notice: ReportNotice | null;
}

/** 상대 메시지 신고(길게 누르기 → 사유 선택 → 접수). */
export function useReportChatMessage(): UseReportChatMessageResult {
  const [isOpen, setOpen] = useState(false);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [notice, setNotice] = useState<ReportNotice | null>(null);
  const { mutate, isPending } = useReportChatMessageMutation();

  const open = useCallback(
    (messageId: number) => {
      // 앞 신고가 끝나기 전에는 새로 열지 않는다(결과 문구가 엇갈리지 않게).
      if (isPending) return;
      setNotice(null);
      setTargetId(messageId);
      setOpen(true);
    },
    [isPending],
  );
  const close = useCallback(() => setOpen(false), []);

  const report = useCallback(
    (messageId: number, reason: ChatMessageReportReason) => {
      mutate(
        { messageId, reason },
        {
          onSuccess: () => setNotice({ tone: 'success', message: REPORT_SUCCESS_MESSAGE }),
          onError: (error) =>
            setNotice({ tone: 'error', message: `신고하지 못했어요. ${error.message}`.trim() }),
        },
      );
    },
    [mutate],
  );

  useEffect(() => {
    if (notice?.tone !== 'success') return;
    const timer = setTimeout(() => setNotice(null), REPORT_SUCCESS_NOTICE_DURATION);
    return () => clearTimeout(timer);
  }, [notice]);

  return { isOpen, targetId, open, close, report, isReporting: isPending, notice };
}
