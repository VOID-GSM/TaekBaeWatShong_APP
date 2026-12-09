import { Pressable, type PressableProps } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { type ColorToken, makeStyles, useTheme } from '../theme';

export interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** `currentColor` 로 그린 SVG 문자열 (`shared/assets/*`). */
  icon: string;
  /** 아이콘만 있어 화면 낭독기가 읽을 이름이 꼭 필요하다. */
  accessibilityLabel: string;
  /**
   * surface: 흰 원 + 카드 그림자 (홈 머리글의 알림 버튼과 같은 모양),
   * soft: 연한 브랜드 배경 (카드 안 보조 버튼). 시안 없음 — 디자인 미대조.
   */
  variant?: 'surface' | 'soft';
  /** regular: 40pt 원 + hitSlop 4 로 터치 영역 44, large: 원 자체가 44pt. */
  size?: 'regular' | 'large';
  iconColor?: ColorToken;
}

/** 아이콘 하나만 있는 둥근 버튼. */
export function IconButton({
  icon,
  variant = 'surface',
  size = 'regular',
  iconColor = variant === 'soft' ? 'textBrand' : 'iconStrong',
  disabled,
  accessibilityState,
  ...props
}: IconButtonProps) {
  const styles = useStyles();
  const theme = useTheme();
  const isDisabled = disabled === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: isDisabled }}
      hitSlop={size === 'regular' ? 4 : undefined}
      {...props}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.container,
        styles[size],
        styles[variant],
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <SvgXml
        xml={icon}
        width={theme.size.iconHeading}
        height={theme.size.iconHeading}
        color={theme.colors[iconColor]}
      />
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, shadow, size }) => ({
  container: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
  regular: { width: size.iconButton, height: size.iconButton },
  large: { width: size.touchTarget, height: size.touchTarget },
  surface: { backgroundColor: colors.bgSurface, ...shadow.card },
  soft: { backgroundColor: colors.bgBrandSoft },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
