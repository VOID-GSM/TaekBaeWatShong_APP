import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OAuthLoginButtons, useAdminLogin } from '@/features/auth';
import { Badge, LogoMark, makeStyles, Typography } from '@/shared/ui';

export function LoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const { isLoading, pendingProvider, error, login } = useAdminLogin();

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.halo}>
          <LogoMark />
        </View>
        <View style={styles.titles}>
          <Badge label="ADMIN" />
          <Typography variant="bodyM" color="textSecondary" align="center">
            학생생활안전부 · VOID · 택배 기사님
          </Typography>
        </View>
      </View>

      <View style={styles.actions}>
        <OAuthLoginButtons
          onLogin={(provider) => login(provider)}
          disabled={isLoading}
          pendingProvider={pendingProvider}
          error={error}
          footer={
            // 관리자로 처음 등록하는 사람은 초대 코드가 있어야 한다.
            <Pressable
              accessibilityRole="link"
              accessibilityState={{ disabled: isLoading }}
              disabled={isLoading}
              onPress={() => router.push('/invite-code-login')}
              style={({ pressed }) => [
                styles.inviteLink,
                pressed && styles.pressed,
                isLoading && styles.disabled,
              ]}
            >
              <Typography variant="bodyMStrong" color="textBrand">
                초대 코드로 처음 등록하기
              </Typography>
            </Pressable>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, opacity, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgSurface },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing['2xl'],
  },
  halo: {
    width: size.logoHalo,
    height: size.logoHalo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { alignItems: 'center', gap: spacing.md },
  inviteLink: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  actions: {
    paddingTop: spacing['3xl'],
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing['2xl'],
  },
}));
