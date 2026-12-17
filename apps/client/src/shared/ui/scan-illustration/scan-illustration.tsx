import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles } from '../theme';

/** 바코드 막대 굵기. 실제 값이 담긴 바코드가 아니라 그림이다. */
const BARS = [3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3];
const FRAME_WIDTH = 240;
const FRAME_HEIGHT = 148;
const CORNER = 28;
const CORNER_WIDTH = 4;
const BAR_HEIGHT = 84;
/** 스캔 선이 가운데에서 위아래로 움직이는 거리 */
const SCAN_TRAVEL = 50;
const SCAN_DURATION_MS = 1_500;

/** 운송장 바코드를 스캔 틀 안에서 훑는 그림. 꾸밈용이라 스크린 리더에서는 숨긴다. */
export function ScanIllustration() {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  // '동작 줄이기'를 켜면 선이 가운데에 멈춰 있다.
  useEffect(() => {
    if (reduceMotion) {
      progress.set(0);
      return;
    }
    progress.set(-1);
    progress.set(
      withRepeat(
        withTiming(1, { duration: SCAN_DURATION_MS, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      ),
    );
  }, [progress, reduceMotion]);
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.get() * SCAN_TRAVEL }],
  }));

  return (
    <View
      style={styles.frame}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
      <View style={styles.bars}>
        {BARS.map((width, index) => (
          <View key={index} style={[styles.bar, { width }]} />
        ))}
      </View>
      <Animated.View style={[styles.line, lineStyle]} />
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius }) => ({
  frame: {
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.bgBrand },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: radius.md,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: radius.md,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: radius.md,
  },
  bottomRight: {
    right: 0,
    bottom: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: radius.md,
  },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 4, height: BAR_HEIGHT },
  bar: { height: BAR_HEIGHT, backgroundColor: colors.textPrimary },
  line: {
    position: 'absolute',
    width: FRAME_WIDTH - CORNER,
    height: 3,
    borderRadius: radius.full,
    backgroundColor: colors.borderFocus,
  },
}));
