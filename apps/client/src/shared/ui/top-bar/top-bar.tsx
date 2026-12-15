import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '../theme';
import { Typography } from '../typography';

export interface TopBarProps {
  title: string;
  /** 제목 아래 한 줄 설명 */
  subtitle?: string;
  /** 제목 오른쪽에 둘 버튼 등 */
  right?: ReactNode;
}

/** 탭 화면 맨 위 큰 제목(라지 타이틀) + 설명. */
export function TopBar({ title, subtitle, right }: TopBarProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.titles}>
        <Typography variant="titlePage" accessibilityRole="header" numberOfLines={1}>
          {title}
        </Typography>
        {subtitle !== undefined && (
          <Typography color="textSecondary" numberOfLines={2}>
            {subtitle}
          </Typography>
        )}
      </View>
      {right}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  titles: { flex: 1, gap: spacing.xs },
}));
