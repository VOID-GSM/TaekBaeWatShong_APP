import { Pressable, type PressableProps, type StyleProp, View, type ViewStyle } from 'react-native';

import { Icon } from '../icon';
import { makeStyles, type TypographyVariant, useTheme } from '../theme';
import { Typography } from '../typography';

export interface CheckboxProps extends Omit<
  PressableProps,
  'children' | 'style' | 'onPress' | 'accessibilityRole' | 'accessibilityState'
> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  labelVariant?: TypographyVariant;
  style?: StyleProp<ViewStyle>;
}

/** 네모 체크 + 라벨. 줄 전체가 누름 영역이다. 시안에 없는 요소 — 디자이너 확인 필요. */
export function Checkbox({
  checked,
  onCheckedChange,
  label,
  labelVariant = 'bodyM',
  disabled,
  accessibilityLabel,
  style,
  ...props
}: CheckboxProps) {
  const styles = useStyles();
  const { size } = useTheme();
  const isDisabled = disabled === true;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked, disabled: isDisabled }}
      {...props}
      disabled={isDisabled}
      onPress={() => onCheckedChange(!checked)}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked && <Icon name="check" color="iconOnBrand" size={size.iconS} />}
      </View>
      <Typography variant={labelVariant} style={styles.label}>
        {label}
      </Typography>
    </Pressable>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchTarget,
  },
  box: {
    width: size.checkbox,
    height: size.checkbox,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
    borderWidth: borderWidth.thick,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSurface,
  },
  boxChecked: {
    borderColor: colors.bgControlChecked,
    backgroundColor: colors.bgControlChecked,
  },
  label: { flex: 1 },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
