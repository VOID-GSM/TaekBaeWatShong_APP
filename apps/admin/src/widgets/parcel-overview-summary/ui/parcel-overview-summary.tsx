import { View } from 'react-native';

import { Card, type ColorToken, makeStyles, Typography } from '@/shared/ui';

/** 아직 불러오지 못한 값은 undefined — 그 칸만 `–` 로 보여 주고 나머지 칸은 그대로 둔다. */
export interface ParcelOverviewSummaryProps {
  pendingCount?: number;
  storedCount?: number;
  overdueCount?: number;
  unassignedCount?: number;
}

interface StatProps {
  label: string;
  value?: number;
  /** 0 보다 클 때 강조할 색 (방치·미배정). */
  alertColor?: ColorToken;
}

function Stat({ label, value, alertColor }: StatProps) {
  const styles = useStyles();
  const color = value !== undefined && value > 0 && alertColor ? alertColor : 'textPrimary';

  return (
    <View
      style={styles.stat}
      accessible
      accessibilityLabel={value === undefined ? `${label}, 불러오지 못함` : `${label} ${value}개`}
    >
      <Typography variant="caption" color="textSecondary">
        {label}
      </Typography>
      <Typography variant="titlePage" color={color}>
        {value ?? '–'}
      </Typography>
    </View>
  );
}

/**
 * 관리자 홈 요약 카드 — 도착 예정 · 보관 중 · 방치 · 구역 미배정 수 (2×2).
 * 시안 없음 — 디자인 미대조. 기존 Card·Typography 토큰으로 구성했다.
 */
export function ParcelOverviewSummary({
  pendingCount,
  storedCount,
  overdueCount,
  unassignedCount,
}: ParcelOverviewSummaryProps) {
  const styles = useStyles();

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Stat label="도착 예정" value={pendingCount} />
        <Stat label="보관 중" value={storedCount} />
      </View>
      <View style={styles.divider} />
      <View style={styles.row}>
        <Stat label="방치" value={overdueCount} alertColor="textDanger" />
        <Stat label="구역 미배정" value={unassignedCount} alertColor="textBrand" />
      </View>
    </Card>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, spacing }) => ({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: spacing.xs },
  divider: { height: borderWidth.thin, backgroundColor: colors.borderDefault },
}));
