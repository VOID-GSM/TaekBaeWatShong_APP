import type { ChatMessageReportReason } from '@taekbae/types';

export interface ReportReasonOption {
  value: ChatMessageReportReason;
  label: string;
}

/** 신고 사유 선택지(보이는 순서). 이용약관 제6조 3호의 금지 행위와 맞춘다. */
export const REPORT_REASON_OPTIONS: readonly ReportReasonOption[] = [
  { value: 'ABUSE', label: '욕설·비방·괴롭힘' },
  { value: 'SEXUAL', label: '음란·성적인 내용' },
  { value: 'PERSONAL_INFO', label: '개인정보 노출' },
  { value: 'SPAM', label: '스팸·광고' },
  { value: 'OTHER', label: '기타 부적절한 내용' },
];
