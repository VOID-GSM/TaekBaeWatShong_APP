import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useEmailLogin } from '@/features/auth';
import { Button, makeStyles, ScreenHeader, TextField, Typography } from '@/shared/ui';

/**
 * 이메일 로그인 — 로그인 화면의 "이메일로 로그인" 버튼으로 들어온다.
 * 성공하면 가드가 약관(미동의)·홈으로 보낸다.
 * 시안 없음 — 기존 입력·버튼 컴포넌트로 구성. 디자인 미대조.
 */
export function EmailLoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const { form, submit, isSubmitting, error } = useEmailLogin();

  const handleBack = () => {
    if (isSubmitting) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="이메일 로그인" onBack={handleBack} />
      <KeyboardAvoidingView
        style={styles.flex}
        // Android 도 edge-to-edge 가 강제라 adjustResize 로 창이 줄지 않는다 — 두 플랫폼 모두 padding.
        behavior="padding"
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <Typography variant="headingH1" accessibilityRole="header">
            이메일과 비밀번호를 입력해 주세요
          </Typography>

          <Controller
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <TextField
                label="이메일"
                placeholder="example@email.com"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                autoComplete="email"
                editable={!isSubmitting}
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={form.control}
            name="password"
            render={({ field, fieldState }) => (
              <TextField
                label="비밀번호"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                autoComplete="current-password"
                editable={!isSubmitting}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
            )}
          />

          <View style={styles.actions}>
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
            <Button label="로그인" variant="dark" loading={isSubmitting} onPress={submit} />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="아직 계정이 없나요? 회원가입"
              accessibilityState={{ disabled: isSubmitting }}
              disabled={isSubmitting}
              onPress={() => router.replace('/email-sign-up')}
              style={({ pressed }) => [
                styles.link,
                pressed && styles.pressed,
                isSubmitting && styles.disabled,
              ]}
            >
              <Typography variant="bodyM" color="textSecondary">
                아직 계정이 없나요?{' '}
                <Typography variant="bodyMStrong" color="textBrand">
                  회원가입
                </Typography>
              </Typography>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, opacity, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing['2xl'],
    paddingHorizontal: spacing.xl,
  },
  actions: { gap: spacing.md, paddingTop: spacing.sm },
  link: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
