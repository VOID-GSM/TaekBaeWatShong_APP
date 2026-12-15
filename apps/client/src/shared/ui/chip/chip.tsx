import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '../theme';
import { Typography } from '../typography';

export interface ChipProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** 여러 개 중 하나를 고르는 알약 모양 선택지. 선택되면 먹색으로 채운다. */
export function Chip({ label, selected = false, style, ...props }: ChipProps) {
  const styles = useStyles();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      {...props}
      style={({ pressed }) => [
        styles.container,
        selected ? styles.selected : styles.unselected,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Typography variant="bodyMStrong" color={selected ? 'textOnDark' : 'textSecondary'}>
        {label}
      </Typography>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: size.buttonM,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  selected: { backgroundColor: colors.bgDark },
  unselected: { backgroundColor: colors.bgNeutralSoft },
  pressed: { opacity: opacity.pressed },
}));
