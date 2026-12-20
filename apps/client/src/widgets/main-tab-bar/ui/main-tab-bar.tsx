import { BlurView } from 'expo-blur';
import type { ComponentRef, RefObject } from 'react';
import { Pressable, type PressableProps, StyleSheet, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { useKeyboardVisible } from '@/shared/hooks';
import { borderWidth, makeStyles, size, spacing, Typography, useTheme } from '@/shared/ui';

/** 블러 세기(1~100). Android 는 `blurReductionFactor`(기본 4)로 나눠 iOS 와 비슷하게 맞춘다. */
const BLUR_INTENSITY = 30;

/**
 * 탭 바 아래 끝과 화면 아래 끝 사이. SafeArea 아래 inset(홈 인디케이터·Android 내비게이션 바)을 모두 비우고
 * 그 위로 조금 더 띄워, 기기와 상관없이 시스템 영역과 겹치지 않게 한다. inset 이 없는 기기(홈 버튼 iPhone 등)도
 * 좌우 여백만큼은 띄운다.
 */
function barBottom(safeAreaBottom: number) {
  return Math.max(safeAreaBottom + spacing.sm, spacing.lg);
}

/**
 * 떠 있는 탭 바가 화면 아래에서 차지하는 높이(탭 바 위 여백 포함).
 * 탭 레이아웃이 이 값을 탭 화면의 SafeArea 아래 inset 으로 넘겨, 화면은 `useSafeAreaInsets().bottom` 만큼
 * 스크롤 끝 여백을 두면 된다. 키보드가 떠 있으면 탭 바를 숨기므로 0 이다.
 */
export function useMainTabBarInset() {
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();

  return keyboardVisible ? 0 : barBottom(insets.bottom) + size.tabBar + spacing.sm;
}

export interface MainTabBarProps extends ViewProps {
  /**
   * Android 에서 블러로 비칠 화면. 탭 화면을 감싼 `BlurTargetView` 의 ref 를 넘긴다.
   * iOS 는 뒤에 그려진 것을 알아서 흐리게 해 쓰지 않는다.
   */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
}

/**
 * 하단 탭 바 (Figma `TabBar/Client`). expo-router 의 `<TabList asChild>` 안에 넣는다.
 * 화면 가장자리에서 띄운 캡슐 모양이고, 옅은 반투명 블러(유리) 배경이라 뒤의 화면이 비친다.
 * 선택된 칸은 브랜드 색 대신 아이콘 뒤 반투명 원으로만 표시해 유리 느낌을 살린다.
 * 키보드가 떠 있는 동안에는 숨겨 입력창이 키보드 바로 위에 붙게 한다.
 */
export function MainTabBar({ style, children, blurTarget, ...props }: MainTabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();

  return (
    <View
      {...props}
      // TabList 가 넘기는 기본 스타일(가로 정렬)은 안쪽 row 가 맡으므로 바깥 틀 스타일로 덮는다.
      style={[
        style,
        styles.container,
        { bottom: barBottom(insets.bottom) },
        keyboardVisible && styles.hidden,
      ]}
    >
      <View style={styles.bar}>
        <BlurView
          tint="light"
          intensity={BLUR_INTENSITY}
          blurTarget={blurTarget}
          // Android 12 미만은 성능 문제로 블러 없이 반투명 면만 그린다.
          blurMethod="dimezisBlurViewSdk31Plus"
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, styles.glass]} />
        <View style={styles.row} accessibilityRole="tablist">
          {children}
        </View>
      </View>
    </View>
  );
}

export interface MainTabButtonProps extends Omit<PressableProps, 'children'> {
  /** `currentColor` 로 선 색을 받는 SVG 문자열 */
  icon: string;
  /** 스크린 리더용 이름. 시안에 글자 라벨이 없다. */
  label: string;
  /** 아이콘 오른쪽 위 빨간 점. 새 알림이 있을 때만 켠다. */
  showDot?: boolean;
  /**
   * 아이콘 오른쪽 위 빨간 숫자 배지(안 읽은 채팅 수 등). 0 보다 크면 점 대신 보여 주고, 99 를 넘으면 `99+`.
   */
  badgeCount?: number;
  /** `<TabTrigger asChild>` 가 넣어 준다. */
  isFocused?: boolean;
  /** `<TabTrigger asChild>` 가 넣어 주지만 이동은 onPress 가 처리하므로 쓰지 않는다. */
  href?: string;
}

// React 19 는 ref 를 일반 prop 으로 넘겨 forwardRef 가 필요 없다. TabTrigger asChild 의 ref 는 props 로 들어온다.
export function MainTabButton({
  icon,
  label,
  showDot = false,
  badgeCount = 0,
  isFocused = false,
  href: _href,
  style,
  ...props
}: MainTabButtonProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const hasBadge = badgeCount > 0;
  const badgeLabel = badgeCount > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(badgeCount);
  const iconNode = (
    <View style={styles.icon}>
      <SvgXml xml={icon} width={size.iconM} height={size.iconM} color={colors.iconStrong} />
      {hasBadge ? (
        <View style={styles.badge}>
          <Typography color="textOnDark" style={styles.badgeText}>
            {badgeLabel}
          </Typography>
        </View>
      ) : (
        showDot && <View style={styles.dot} />
      )}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={
        hasBadge
          ? `${label}, 안 읽은 항목 ${badgeCount}개`
          : showDot
            ? `${label}, 새 알림 있음`
            : label
      }
      accessibilityState={{ selected: isFocused }}
      {...props}
      // TabTrigger 가 넘기는 기본 스타일(가로·양끝 정렬)은 시안과 달라 이 버튼 스타일로 덮는다.
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        styles.tab,
        state.pressed && styles.pressed,
      ]}
    >
      {/* 선택된 칸은 아이콘 뒤에 반투명 원을 깔아 표시한다(아이콘 색은 그대로). */}
      <View style={[styles.indicator, isFocused && styles.indicatorSelected]}>{iconNode}</View>
    </Pressable>
  );
}

/** 배지에 보여 줄 최대 숫자. 넘으면 `99+`. */
const MAX_BADGE_COUNT = 99;
/** 숫자 배지 높이(테두리 포함) */
const BADGE_HEIGHT = 18;

// 점 지름 7 + 양쪽 테두리
const DOT_SIZE = 7 + borderWidth.thick * 2;
// 점 중심: 아이콘의 오른쪽 위 모서리 근처 (아이콘 상자 기준)
const DOT_CENTER_X = size.iconM - 1;
const DOT_CENTER_Y = 1;

const useStyles = makeStyles(({ colors, opacity, radius, shadow, size, spacing, typography }) => ({
  container: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'column',
    justifyContent: 'flex-start',
    // boxShadow 가 캡슐 모양을 따라가도록 바깥 틀에도 같은 둥글기를 준다.
    borderRadius: radius.full,
    ...shadow.floating,
  },
  hidden: { display: 'none' },
  bar: {
    height: size.tabBar,
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderGlass,
    // 블러가 둥근 모서리 밖으로 새지 않게 자른다.
    overflow: 'hidden',
  },
  glass: { backgroundColor: colors.bgGlass },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xsPlus },
  tab: { flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
  // 칸 너비로 늘이지 않고 지름이 정해진 원으로 둔다. radius.full(999) 대신 지름의 절반을 줘
  // 플랫폼마다 큰 radius 를 다르게 자르는 차이 없이 항상 원으로 그려지게 한다.
  indicator: {
    width: size.tabIndicator,
    height: size.tabIndicator,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: size.tabIndicator / 2,
  },
  indicatorSelected: { backgroundColor: colors.bgGlassSelected },
  icon: { width: size.iconM, height: size.iconM },
  dot: {
    position: 'absolute',
    top: DOT_CENTER_Y - DOT_SIZE / 2,
    left: DOT_CENTER_X - DOT_SIZE / 2,
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.full,
    borderWidth: borderWidth.thick,
    borderColor: colors.bgSurface,
    backgroundColor: colors.textDanger,
  },
  // 점과 같은 자리에서 왼쪽 끝을 점 중심에 맞추고, 자릿수가 늘면 오른쪽으로 넓어진다. 시안에 없어 임의로 정했다.
  badge: {
    position: 'absolute',
    top: DOT_CENTER_Y - BADGE_HEIGHT / 2,
    left: DOT_CENTER_X - BADGE_HEIGHT / 2,
    minWidth: BADGE_HEIGHT,
    height: BADGE_HEIGHT,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: borderWidth.thick,
    borderColor: colors.bgSurface,
    backgroundColor: colors.textDanger,
  },
  badgeText: { ...typography.caption, fontSize: 10, lineHeight: 12 },
  pressed: { opacity: opacity.pressed },
}));
