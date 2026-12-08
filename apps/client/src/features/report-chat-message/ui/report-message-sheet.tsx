import type { ChatMessageReportReason } from '@taekbae/types';
import { useMemo } from 'react';

import { ActionSheet, type ActionSheetOption } from '@/shared/ui';

import { REPORT_REASON_OPTIONS } from '../model/report-reasons';

export interface ReportMessageSheetProps {
  visible: boolean;
  /** 신고할 메시지. 없으면 사유를 골라도 아무것도 하지 않는다. */
  messageId: number | null;
  onSelect: (messageId: number, reason: ChatMessageReportReason) => void;
  onClose: () => void;
}

/**
 * 메시지 신고 사유 선택 시트. 사유를 누르면 바로 접수한다. 시안 없음 — 디자인 미대조.
 * 항목마다 메시지 id 를 묶어 두어, 시트가 닫힌 뒤(iOS onDismiss) 불려도 신고 대상이 바뀌지 않는다.
 */
export function ReportMessageSheet({
  visible,
  messageId,
  onSelect,
  onClose,
}: ReportMessageSheetProps) {
  const options = useMemo<ActionSheetOption[]>(
    () =>
      REPORT_REASON_OPTIONS.map(({ value, label }) => ({
        label,
        onPress: () => {
          if (messageId !== null) onSelect(messageId, value);
        },
      })),
    [messageId, onSelect],
  );

  return (
    <ActionSheet
      visible={visible}
      title="이 메시지를 신고하는 이유를 골라 주세요"
      options={options}
      onClose={onClose}
    />
  );
}
