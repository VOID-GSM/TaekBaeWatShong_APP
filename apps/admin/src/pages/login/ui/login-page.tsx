import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OAuthLoginButtons, useAdminLogin } from '@/features/auth';
import { BrandSurface, Button, makeStyles, Mascot, motion, size, Typography } from '@/shared/ui';

export function LoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const { isLoading, pendingProvider, error, login } = useAdminLogin();
  const reduceMotion = useReducedMotion();
  const enter = (delay: number) =>
    reduceMotion ? undefined : FadeInDown.duration(motion.slow).delay(delay);

  return (
    <BrandSurface tone="glow" angle={180} style={styles.screen}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Animated.View entering={enter(0)} style={styles.mascot}>
            <Mascot pose="box" width={size.mascotHero} />
          </Animated.View>
          <Animated.View entering={enter(120)} style={styles.titles}>
            <Typography variant="displayTitle" align="center" accessibilityRole="header">
              {'택배왔숑 관리자,\n오늘도 반가워요'}
            </Typography>
          </Animated.View>
        </View>

        <Animated.View entering={enter(240)} style={styles.actions}>
          <OAuthLoginButtons
            onLogin={(provider) => login(provider)}
            disabled={isLoading}
            pendingProvider={pendingProvider}
            error={error}
            footer={
              <>
                {/* 이메일 로그인·가입 진입 — 시안 없음, 디자인 미대조. */}
                <Button
                  label="이메일로 로그인"
                  variant="outline"
                  labelVariant="buttonL"
                  disabled={isLoading}
                  onPress={() => router.push('/email-login')}
                  style={styles.button}
                />
                <View style={styles.links}>
                  {/* 관리자로 처음 등록하는 사람은 초대 코드가 있어야 한다. */}
                  <Pressable
                    accessibilityRole="link"
                    accessibilityState={{ disabled: isLoading }}
                    disabled={isLoading}
                    onPress={() => router.push('/invite-code-login')}
                    style={({ pressed }) => [
                      styles.link,
                      pressed && styles.pressed,
                      isLoading && styles.disabled,
                    ]}
                  >
                    <Typography variant="bodyMStrong" color="textBrand">
                      초대 코드로 처음 등록하기
                    </Typography>
                  </Pressable>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityState={{ disabled: isLoading }}
                    disabled={isLoading}
                    onPress={() => router.push('/signup')}
                    style={({ pressed }) => [
                      styles.link,
                      pressed && styles.pressed,
                      isLoading && styles.disabled,
                    ]}
                  >
                    <Typography variant="bodyMStrong" color="textBrand">
                      이메일로 관리자 가입
                    </Typography>
                  </Pressable>
                </View>
              </>
            }
          />
        </Animated.View>
      </SafeAreaView>
    </BrandSurface>
  );
}

const useStyles = makeStyles(({ opacity, size, spacing }) => ({
  screen: { flex: 1 },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing['3xl'],
    paddingHorizontal: spacing['2xl'],
  },
  titles: { alignItems: 'center', gap: spacing.sm },
  mascot: { alignItems: 'center', gap: spacing.sm },
  button: { height: size.buttonL },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  link: {
    justifyContent: 'center',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  actions: {
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
}));
