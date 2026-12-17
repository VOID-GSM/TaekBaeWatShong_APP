import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { Mascot, type MascotPose } from '../mascot';
import { makeStyles, useTheme } from '../theme';
import { Typography } from '../typography';

export interface EmptyStateProps {
  title: string;
  description?: string;
  /** 마스코트 포즈. 빈 목록은 sleep, 오류는 sit 을 권장한다. */
  pose?: MascotPose;
  /** 아래에 둘 버튼 (예: 다시 시도) */
  action?: ReactNode;
  /** 제목을 스크린 리더에 바로 알린다 (오류 안내) */
  alert?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** 마스코트 + 안내 문구로 보여 주는 빈 상태·오류 상태. */
export function EmptyState({
  title,
  description,
  pose = 'sleep',
  action,
  alert = false,
  style,
}: EmptyStateProps) {
  const styles = useStyles();
  const { size } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <Mascot pose={pose} width={size.mascotEmpty} />
      <View style={styles.copy}>
        <Typography
          variant="bodyMStrong"
          color="textSecondary"
          align="center"
          accessibilityRole={alert ? 'alert' : undefined}
        >
          {title}
        </Typography>
        {description !== undefined && (
          <Typography variant="caption" color="textTertiary" align="center">
            {description}
          </Typography>
        )}
      </View>
      {action}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing['3xl'],
    paddingHorizontal: spacing['2xl'],
  },
  copy: { alignItems: 'center', gap: spacing.xs },
}));
