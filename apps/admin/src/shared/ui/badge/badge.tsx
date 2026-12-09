import { type StyleProp, View, type ViewProps, type ViewStyle } from 'react-native';

import { type ColorToken, makeStyles } from '../theme';
import { Typography } from '../typography';

type BadgeTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

export interface BadgeProps extends Omit<ViewProps, 'children' | 'style'> {
  label: string;
  tone?: BadgeTone;
  /** s: 구역 칩처럼 작은 배지 (Figma `Zone chip`) */
  size?: 's' | 'm';
  style?: StyleProp<ViewStyle>;
}

const LABEL_COLOR: Record<BadgeTone, ColorToken> = {
  brand: 'textBrand',
  success: 'textSuccess',
  warning: 'textWarning',
  danger: 'textDanger',
  neutral: 'textSecondary',
};

export function Badge({ label, tone = 'brand', size = 'm', style, ...props }: BadgeProps) {
  const styles = useStyles();

  return (
    <View {...props} style={[styles.container, styles[size], styles[tone], style]}>
      <Typography variant="caption" color={LABEL_COLOR[tone]} numberOfLines={1}>
        {label}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  s: { paddingHorizontal: spacing.sm, paddingVertical: spacing['2xs'] },
  m: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  brand: { backgroundColor: colors.bgBrandSoft },
  success: { backgroundColor: colors.bgSuccessSoft },
  warning: { backgroundColor: colors.bgWarningSoft },
  danger: { backgroundColor: colors.bgDangerSoft },
  neutral: { backgroundColor: colors.bgNeutralSoft },
}));
