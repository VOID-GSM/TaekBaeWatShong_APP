import { View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { Zone } from '../model/zone';

/** 구역 한 칸. 보관 중인 택배가 있으면 글자 원을 주황색으로 채우고, 없으면 회색으로 둔다. */
export function ZoneTile({ zone }: { zone: Zone }) {
  const styles = useStyles();
  const isEmpty = zone.count === 0;

  return (
    <View
      style={styles.tile}
      accessible
      accessibilityLabel={`${zone.letter}구역 보관 중 ${zone.count}개`}
    >
      <View style={[styles.letter, isEmpty ? styles.letterEmpty : styles.letterActive]}>
        <Typography variant="bodyMStrong" color={isEmpty ? 'textTertiary' : 'textOnBrand'}>
          {zone.letter}
        </Typography>
      </View>
      <Typography
        variant="bodyMStrong"
        color={isEmpty ? 'textTertiary' : 'textPrimary'}
        style={styles.count}
      >
        {zone.count}개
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
    width: size.iconButton,
    height: size.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  letterActive: { backgroundColor: colors.bgBrand },
  letterEmpty: { backgroundColor: colors.bgNeutralSoft },
  count: { flex: 1, textAlign: 'right' },
}));
