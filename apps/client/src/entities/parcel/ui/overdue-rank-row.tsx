import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { OverdueRank } from '../model/parcel';

/** 방치 순위 한 줄 — 순위 숫자 · 이름 · 방치 시간. 1위만 강조한다. */
export function OverdueRankRow({ item }: { item: OverdueRank }) {
  const styles = useStyles();
  const isTop = item.rank === 1;

  return (
    <View style={styles.row}>
      <View style={[styles.rank, isTop ? styles.rankTop : styles.rankOther]}>
        <Typography variant="bodyMStrong" color={isTop ? 'textOnDark' : 'textSecondary'}>
          {item.rank}
        </Typography>
      </View>
      <Typography variant="bodyMStrong" numberOfLines={1} style={styles.name}>
        {item.ownerName}
      </Typography>
      <View style={styles.timeCol}>
        <Typography variant="bodyMStrong" color="textDanger">
          {item.overdueFor}
        </Typography>
        <Typography variant="caption" color="textTertiary">
          방치 중
        </Typography>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rank: {
    width: size.rankBadge,
    height: size.rankBadge,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  rankTop: { backgroundColor: colors.bgDark },
  rankOther: { backgroundColor: colors.bgNeutralSoft },
  name: { flex: 1 },
  timeCol: { alignItems: 'flex-end', gap: spacing['2xs'] },
}));
