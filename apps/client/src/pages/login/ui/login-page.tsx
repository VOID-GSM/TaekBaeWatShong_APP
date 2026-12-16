import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loginWithDataGsm, useAuthStore } from '@/features/auth';
import {
  BrandSurface,
  Button,
  DataGsmIcon,
  makeStyles,
  Mascot,
  motion,
  size,
  spacing,
  Typography,
} from '@/shared/ui';

/** 마스코트가 위아래로 둥실 떠 있는 폭과 한 번 오르내리는 시간 */
const FLOAT_DISTANCE = spacing.sm;
const FLOAT_DURATION = 1600;

export function LoginPage() {
  const styles = useStyles();
  const status = useAuthStore((state) => state.status);
  const error = useAuthStore((state) => state.error);
  const reduceMotion = useReducedMotion();

  const float = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    float.set(
      withRepeat(
        withTiming(1, { duration: FLOAT_DURATION, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
  }, [float, reduceMotion]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -FLOAT_DISTANCE * float.get() }],
  }));

  const enter = (delay: number) =>
    reduceMotion ? undefined : FadeInDown.duration(motion.slow).delay(delay);

  const handleLogin = () => {
    // 실패 문구는 스토어의 error 로 화면에 표시한다. 취소는 error 를 남기지 않아 조용히 넘어간다.
    loginWithDataGsm().catch(() => {});
  };

  return (
    <BrandSurface gradient="glow" angle={180} style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Animated.View entering={enter(0)} style={[styles.mascot, floatStyle]}>
            <Mascot pose="box" width={size.mascotHero} />
          </Animated.View>

          <Animated.View entering={enter(120)} style={styles.copy}>
            <Typography variant="displayTitle" align="center" accessibilityRole="header">
              {'택배왔숑에 오신 것을\n환영해요 :)'}
            </Typography>
          </Animated.View>
        </View>

        <Animated.View entering={enter(240)} style={styles.actions}>
          {error !== null && (
            <Typography
              variant="caption"
              color="textDanger"
              align="center"
              accessibilityRole="alert"
            >
              {error}
            </Typography>
          )}
          <Button
            label="DataGSM으로 시작하기"
            variant="dark"
            leftIcon={<DataGsmIcon />}
            loading={status === 'loading'}
            onPress={handleLogin}
          />
        </Animated.View>
      </SafeAreaView>
    </BrandSurface>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  screen: { flex: 1 },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['2xl'],
  },
  mascot: { alignItems: 'center', gap: spacing.sm },
  copy: { alignItems: 'center', gap: spacing.sm, marginTop: spacing['3xl'] },
  actions: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
}));
