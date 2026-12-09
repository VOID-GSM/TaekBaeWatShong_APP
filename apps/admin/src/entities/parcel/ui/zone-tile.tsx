import { View } from 'react-native';

import { BrandSurface, makeStyles, Typography } from '@/shared/ui';

import type { ZoneStock } from '../model/parcel-overview';

/** 선반 칸 하나의 보관 수 (Figma `ZoneTile`). 0개면 회색으로 보인다. */
export function ZoneTile({ stock }: { stock: ZoneStock }) {
  const styles = useStyles();
  const isEmpty = stock.count === 0;
  const letter = (
    <Typography variant="headingH1" color="textOnBrand">
      {stock.zone}
    </Typography>
  );

  return (
    <View
      accessible
      accessibilityLabel={`${stock.zone}구역 보관 중 ${stock.count}개`}
      style={[styles.tile, isEmpty ? styles.tileEmpty : styles.tileActive]}
    >
      {isEmpty ? (
        <View style={[styles.letterBox, styles.letterBoxEmpty]}>{letter}</View>
      ) : (
        <BrandSurface style={styles.letterBox}>{letter}</BrandSurface>
      )}
      <View style={styles.col}>
        <Typography variant="micro" color="textTertiary" numberOfLines={1}>
          보관 중
        </Typography>
        <Typography variant="headingH2" color={isEmpty ? 'textTertiary' : 'textPrimary'}>
          {stock.count}개
        </Typography>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, shadow, size, spacing }) => ({
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    ...shadow.card,
  },
  tileActive: {
    borderWidth: borderWidth.thin,
    borderColor: colors.borderBrand,
    backgroundColor: colors.bgSurface,
  },
  // 시안의 빈 칸은 테두리가 없어 2 만큼 낮다.
  tileEmpty: { backgroundColor: colors.bgNeutralSoft },
  letterBox: {
    width: size.zoneLetter,
    height: size.zoneLetter,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  letterBoxEmpty: { backgroundColor: colors.borderStrong },
  col: { flex: 1 },
}));
