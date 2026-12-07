import type { ChatMessageReportReason } from '@taekbae/types';
import { useMemo } from 'react';

import { ActionSheet, type ActionSheetOption } from '@/shared/ui';

import { REPORT_REASON_OPTIONS } from '../model/report-reasons';

export interface ReportMessageSheetProps {
  visible: boolean;
  onSelect: (reason: ChatMessageReportReason) => void;
  onClose: () => void;
}

/** 메시지 신고 사유 선택 시트. 사유를 누르면 바로 접수한다. 시안 없음 — 디자인 미대조. */
export function ReportMessageSheet({ visible, onSelect, onClose }: ReportMessageSheetProps) {
  const options = useMemo<ActionSheetOption[]>(
    () =>
      REPORT_REASON_OPTIONS.map(({ value, label }) => ({ label, onPress: () => onSelect(value) })),
    [onSelect],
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
