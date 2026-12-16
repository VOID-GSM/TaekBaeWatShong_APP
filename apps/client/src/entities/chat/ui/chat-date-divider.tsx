import { type StyleProp, View, type ViewStyle } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

export interface ChatDateDividerProps {
  /** `2026년 7월 6일` */
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** 대화 중 날짜가 바뀌는 지점의 날짜 표시 (시안 C11). */
export function ChatDateDivider({ label, style }: ChatDateDividerProps) {
  const styles = useStyles();

  return (
    <View style={[styles.pill, style]}>
      <Typography variant="caption" color="textSecondary" accessibilityRole="header">
        {label}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  pill: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.bgNeutralSoft,
  },
}));
