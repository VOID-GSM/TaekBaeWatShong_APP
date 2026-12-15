import { Pressable, type PressableProps, View } from 'react-native';

import { Icon, type IconName } from '../icon';
import { borderWidth, makeStyles, useTheme } from '../theme';

export interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  icon: IconName;
  accessibilityLabel: string;
  /**
   * 오른쪽 위 빨간 점 (하단 탭 바 `MainTabButton` 의 점과 같은 모양). 예: 안 읽은 알림.
   * 점은 스크린 리더가 읽지 않으므로 `accessibilityLabel` 에 의미를 함께 넣는다.
   */
  showDot?: boolean;
}

/** 배경 없는 아이콘 버튼(터치 영역 40 + hitSlop). 예: 홈 헤더의 알림 버튼. */
export function IconButton({ icon, showDot = false, ...props }: IconButtonProps) {
  const styles = useStyles();
  const { size } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      {...props}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <Icon name={icon} size={size.iconL} />
      {showDot && <View testID="icon-button-dot" style={styles.dot} />}
    </Pressable>
  );
}

// 탭 바 점과 같은 크기: 지름 7 + 양쪽 흰 테두리
const DOT_SIZE = 7 + borderWidth.thick * 2;

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  container: {
    width: size.iconButton,
    height: size.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  // 시안에 없는 요소 — 아이콘 오른쪽 위에 둔다(위치는 임의, 디자이너 확인 필요).
  dot: {
    position: 'absolute',
    top: spacing.xsPlus,
    right: spacing.xsPlus,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.full,
    borderWidth: borderWidth.thick,
    borderColor: colors.bgApp,
    backgroundColor: colors.textDanger,
  },
  pressed: { opacity: opacity.pressed },
}));
