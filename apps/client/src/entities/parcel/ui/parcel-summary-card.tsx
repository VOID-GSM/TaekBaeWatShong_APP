import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { ParcelSummary } from '../model/parcel';

export interface ParcelSummaryCardProps {
  summary: ParcelSummary;
  /** 카드 아래쪽에 둘 링크 등 */
  footer?: ReactNode;
}

/** 홈 맨 위 요약 카드. 연한 살구 면 위에 전체 개수와 도착·방치 개수만 담백하게 보여 준다. */
export function ParcelSummaryCard({ summary, footer }: ParcelSummaryCardProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.total}>
          <Typography color="textPrimary">전체</Typography>
          <Typography variant="displayNumber">{summary.total}개</Typography>
        </View>
        <Stat value={summary.arrived} label="도착" />
        <Stat value={summary.overdue} label="방치" />
      </View>

      {footer}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const styles = useStyles();

  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}개`}>
      <Typography color="textPrimary">{label}</Typography>
      <Typography variant="titlePage" color="textPrimary" style={styles.value}>
        {value}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing, typography }) => ({
  container: {
    gap: spacing.xl,
    padding: spacing['2xl'],
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgBrandSofter,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing['2xl'] },
  total: { flex: 1 },
  stat: { alignItems: 'center' },
  // 전체 개수와 행간을 맞춰 라벨과 숫자의 줄이 나란하게 한다.
  value: { lineHeight: typography.displayNumber.lineHeight },
}));
