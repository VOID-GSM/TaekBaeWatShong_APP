import type { StyleProp, TextStyle } from 'react-native';

import { Typography } from '@/shared/ui';

export interface ChatDateDividerProps {
  /** `2026년 7월 6일` */
  label: string;
  style?: StyleProp<TextStyle>;
}

/** 대화 중 날짜가 바뀌는 지점의 날짜 표시 (시안 C11). */
export function ChatDateDivider({ label, style }: ChatDateDividerProps) {
  return (
    <Typography
      variant="bodyMStrong"
      color="textTertiary"
      align="center"
      accessibilityRole="header"
      style={style}
    >
      {label}
    </Typography>
  );
}
