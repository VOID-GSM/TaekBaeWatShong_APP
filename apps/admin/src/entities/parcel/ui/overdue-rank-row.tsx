import { View } from 'react-native';

import { BrandSurface, Card, makeStyles, Typography } from '@/shared/ui';

import type { StoredParcel } from '../model/parcel-overview';

export interface OverdueRankRowProps {
  rank: number;
  parcel: StoredParcel;
}

/** 방치자 순위 한 줄 (Figma `RankRow`). */
export function OverdueRankRow({ rank, parcel }: OverdueRankRowProps) {
  const styles = useStyles();

  return (
    <Card rounded="lg" style={styles.row}>
      <RankCircle rank={rank} />
      <View style={styles.col}>
        <Typography numberOfLines={1}>{parcel.ownerName}</Typography>
        <Typography variant="caption" color="textSecondary" numberOfLines={1}>
          {parcel.alias} · {parcel.zone === null ? '구역 미배정' : `${parcel.zone}구역`}
        </Typography>
      </View>
      <View style={styles.timeCol}>
        <Typography color="textDanger">{parcel.overdueFor}</Typography>
        <Typography variant="micro" color="textTertiary">
          방치 중
        </Typography>
      </View>
    </Card>
  );
}

/** 1위 네이비 · 2위 브랜드 그라디언트 · 3위 연한 브랜드 */
function RankCircle({ rank }: { rank: number }) {
  const styles = useStyles();
  const label = (
    <Typography variant="headingH2" color={rank <= 2 ? 'textOnBrand' : 'textBrand'}>
      {rank}
    </Typography>
  );

  if (rank > 2) return <View style={[styles.rank, styles.rankSoft]}>{label}</View>;
  return rank === 1 ? (
    <BrandSurface tone="navy" angle={180} style={styles.rank}>
      {label}
    </BrandSurface>
  ) : (
    <BrandSurface style={styles.rank}>{label}</BrandSurface>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rank: {
    width: size.avatarS,
    height: size.avatarS,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  rankSoft: { backgroundColor: colors.bgBrandSofter },
  col: { flex: 1, gap: spacing['2xs'] },
  timeCol: { alignItems: 'flex-end' },
}));
