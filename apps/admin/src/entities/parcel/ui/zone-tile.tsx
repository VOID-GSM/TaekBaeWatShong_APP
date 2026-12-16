import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { ZoneStock } from '../model/parcel-overview';

/** 구역 한 칸. 보관 중인 택배가 있으면 글자 원을 주황색으로 채우고, 없으면 회색으로 둔다. */
export function ZoneTile({ stock }: { stock: ZoneStock }) {
  const styles = useStyles();
  const isEmpty = stock.count === 0;

  return (
    <View
      style={styles.tile}
      accessible
      accessibilityLabel={`${stock.zone}구역 보관 중 ${stock.count}개`}
    >
      <View style={[styles.letter, isEmpty ? styles.letterEmpty : styles.letterActive]}>
        <Typography variant="bodyMStrong" color={isEmpty ? 'textTertiary' : 'textOnBrand'}>
          {stock.zone}
        </Typography>
      </View>
      <Typography
        variant="bodyMStrong"
        color={isEmpty ? 'textTertiary' : 'textPrimary'}
        style={styles.count}
      >
        {stock.count}개
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
  },
  letter: {
    width: size.zoneLetter,
    height: size.zoneLetter,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  letterActive: { backgroundColor: colors.bgBrand },
  letterEmpty: { backgroundColor: colors.bgNeutralSoft },
  count: { flex: 1, textAlign: 'right' },
}));
