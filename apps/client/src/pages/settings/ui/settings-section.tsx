import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Card, makeStyles, Typography } from '@/shared/ui';

export interface SettingsSectionProps {
  /** 섹션 이름 (예: `정보`). 없으면 카드만 그린다. */
  title?: string;
  children: ReactNode;
}

/** 설정 목록의 묶음 — 작은 제목 + 행을 쌓은 카드. 시안 없음 — 디자인 미대조. */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  const styles = useStyles();

  return (
    <View style={styles.section}>
      {title !== undefined && (
        <Typography
          variant="bodyMStrong"
          color="textSecondary"
          accessibilityRole="header"
          style={styles.title}
        >
          {title}
        </Typography>
      )}
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  section: { gap: spacing.sm },
  title: { paddingHorizontal: spacing.sm },
  // 목록 행이 자기 여백·모서리를 가진다.
  card: { padding: 0 },
}));
