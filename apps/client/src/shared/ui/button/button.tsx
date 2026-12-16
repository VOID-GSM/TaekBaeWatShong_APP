import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { type ColorToken, makeStyles, type TypographyVariant, useTheme } from '../theme';
import { Typography } from '../typography';

/** dark: 로그인 등 주 버튼 · brand: 브랜드 단색 · dangerSoft: 연한 빨강 · neutral: 연한 회색(카드 안 보조 동작) · outline: 흰 배경 + 테두리(취소 등 보조) */
export type ButtonVariant = 'dark' | 'brand' | 'dangerSoft' | 'neutral' | 'outline';
/** l: 높이 56 · m: 높이 40(카드 안 버튼) */
export type ButtonSize = 'l' | 'm';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 라벨 왼쪽 아이콘. 로딩 중에는 인디케이터로 바뀐다. */
  leftIcon?: ReactNode;
  /** 라벨 타이포. 시안마다 버튼 글자 스타일이 달라 열어 둔다. */
  labelVariant?: TypographyVariant;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** 누르는 동안 줄어드는 비율. 떼면 살짝 튕기며 돌아온다. */
const PRESSED_SCALE = 0.97;
const PRESS_IN_SPRING = { stiffness: 600, damping: 40, mass: 1 };
const PRESS_OUT_SPRING = { stiffness: 400, damping: 18, mass: 1 };

const labelColors: Record<ButtonVariant, ColorToken> = {
  dark: 'textOnDark',
  brand: 'textOnBrand',
  dangerSoft: 'textDanger',
  neutral: 'textSecondary',
  outline: 'textPrimary',
};

export function Button({
  label,
  variant = 'dark',
  size = 'l',
  leftIcon,
  labelVariant = size === 'm' ? 'bodyMStrong' : 'buttonL',
  loading = false,
  disabled,
  accessibilityLabel,
  style,
  ...props
}: ButtonProps) {
  const styles = useStyles();
  const { colors, opacity } = useTheme();
  const reduceMotion = useReducedMotion();
  const pressProgress = useSharedValue(0);
  const isDisabled = disabled === true || loading;
  const labelColor = labelColors[variant];

  // '동작 줄이기'를 켠 사용자에게는 크기 변화 대신 투명도로만 눌림을 보여 준다.
  // 이 스타일이 배열 맨 뒤에서 opacity 를 덮어쓰므로, 비활성 투명도도 여기서 같이 계산한다.
  const baseOpacity = isDisabled ? opacity.disabled : 1;
  const pressStyle = useAnimatedStyle(() =>
    reduceMotion
      ? {
          opacity: interpolate(
            pressProgress.get(),
            [0, 1],
            [baseOpacity, baseOpacity * opacity.pressed],
          ),
        }
      : { transform: [{ scale: interpolate(pressProgress.get(), [0, 1], [1, PRESSED_SCALE]) }] },
  );

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      {...props}
      disabled={isDisabled}
      onPressIn={(event) => {
        pressProgress.set(reduceMotion ? 1 : withSpring(1, PRESS_IN_SPRING));
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressProgress.set(reduceMotion ? 0 : withSpring(0, PRESS_OUT_SPRING));
        props.onPressOut?.(event);
      }}
      style={[
        styles.container,
        styles[size],
        styles[variant],
        isDisabled && styles.disabled,
        style,
        pressStyle,
      ]}
    >
      {loading ? <ActivityIndicator color={colors[labelColor]} style={styles.icon} /> : leftIcon}
      <Typography variant={labelVariant} color={labelColor} numberOfLines={1}>
        {label}
      </Typography>
    </AnimatedPressable>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, shadow, size, spacing }) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: spacing.md,
    overflow: 'hidden',
  },
  l: {
    height: size.buttonL,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  m: {
    height: size.buttonM,
    paddingHorizontal: spacing['2xl'],
    borderRadius: radius.md,
  },
  dark: { backgroundColor: colors.bgDark, ...shadow.card },
  brand: { backgroundColor: colors.bgBrand },
  dangerSoft: { backgroundColor: colors.bgDangerSoft },
  neutral: { backgroundColor: colors.bgNeutralSoft },
  outline: {
    backgroundColor: colors.bgSurface,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
  },
  disabled: { opacity: opacity.disabled },
  icon: { width: size.iconM, height: size.iconM },
}));
