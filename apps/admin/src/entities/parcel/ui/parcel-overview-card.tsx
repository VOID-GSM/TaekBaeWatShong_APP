import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

export interface ParcelOverviewCardProps {
  /** 도착(보관 중)·미도착·방치 수. 아직 값이 없으면(요청 중·실패) undefined. */
  stored: number | undefined;
  pending: number | undefined;
  overdue: number | undefined;
  /** 카드 아래쪽에 둘 링크 등 */
  footer?: ReactNode;
}

/** 관리자 홈 맨 위 요약 카드. 연한 살구 면 위에 숫자 세 개만 담백하게 보여 준다 (사용자 앱 요약 카드와 같은 모양). */
export function ParcelOverviewCard({ stored, pending, overdue, footer }: ParcelOverviewCardProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Stat label="도착" value={stored} emphasis />
        <Stat label="미도착" value={pending} />
        <Stat label="방치 경고" value={overdue} />
      </View>
      {footer}
    </View>
  );
}

interface StatProps {
  label: string;
  value: number | undefined;
  /** 가장 큰 숫자로 왼쪽에 둔다. */
  emphasis?: boolean;
}

function Stat({ label, value, emphasis = false }: StatProps) {
  const styles = useStyles();

  return (
    <View
      accessible
      accessibilityLabel={value === undefined ? `${label}, 값 없음` : `${label} ${value}개`}
      style={emphasis ? styles.main : styles.stat}
    >
      <Typography color="textPrimary">{label}</Typography>
      <Typography
        variant={emphasis ? 'displayNumber' : 'titlePage'}
        color="textPrimary"
        numberOfLines={1}
        style={styles.value}
      >
        {value === undefined ? '–' : emphasis ? `${value}개` : value}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing, typography }) => ({
  container: {
    gap: spacing.lg,
    padding: spacing['2xl'],
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgBrandSofter,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing['2xl'] },
  main: { flex: 1 },
  stat: { alignItems: 'center' },
  // 큰 숫자와 행간을 맞춰 라벨과 숫자의 줄이 나란하게 한다.
  value: { lineHeight: typography.displayNumber.lineHeight },
}));
