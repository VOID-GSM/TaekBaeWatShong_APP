import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { StoredParcel } from '../model/parcel-overview';

export interface OverdueRankRowProps {
  rank: number;
  parcel: StoredParcel;
}

/** 방치 순위 한 줄 — 순위 숫자 · 이름/별칭·구역 · 방치 시간. 1위만 강조한다. 카드 안에 쌓아 쓴다. */
export function OverdueRankRow({ rank, parcel }: OverdueRankRowProps) {
  const styles = useStyles();
  const isTop = rank === 1;

  return (
    <View style={styles.row}>
      <View style={[styles.rank, isTop ? styles.rankTop : styles.rankOther]}>
        <Typography variant="bodyMStrong" color={isTop ? 'textOnDark' : 'textSecondary'}>
          {rank}
        </Typography>
      </View>
      <View style={styles.col}>
        <Typography variant="bodyMStrong" numberOfLines={1}>
          {parcel.ownerName}
        </Typography>
        <Typography variant="caption" color="textSecondary" numberOfLines={1}>
          {parcel.alias} · {parcel.zone === null ? '구역 미배정' : `${parcel.zone}구역`}
        </Typography>
      </View>
      <View style={styles.timeCol}>
        <Typography variant="bodyMStrong" color="textDanger">
          {parcel.overdueFor}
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
  col: { flex: 1, gap: spacing['2xs'] },
  timeCol: { alignItems: 'flex-end', gap: spacing['2xs'] },
}));
