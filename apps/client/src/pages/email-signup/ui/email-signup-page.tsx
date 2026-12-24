import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmailSignUpForm, useEmailSignUpForm } from '@/features/auth';
import { useGoBack } from '@/shared/hooks';
import { Button, makeStyles, ScreenHeader, Typography, useTheme } from '@/shared/ui';

/** 이메일 회원가입 화면. 가입되면 바로 로그인되어 라우트 가드가 약관 동의 화면으로 보낸다. */
export function EmailSignUpPage() {
  const styles = useStyles();
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  const router = useRouter();
  // 가입은 됐는데 로그인 상태를 만들지 못하면, 다시 가입하지 않게 이메일 로그인 화면으로 보낸다.
  const form = useEmailSignUpForm({
    onSignedUpWithoutLogin: (email) =>
      router.replace({ pathname: '/email-login', params: { email, signedUp: '1' } }),
  });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="이메일로 회원가입" onBack={goBack} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <EmailSignUpForm form={form} />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          {form.submitError !== null && (
            <Typography
              variant="caption"
              color="textDanger"
              align="center"
              accessibilityRole="alert"
            >
              {form.submitError}
            </Typography>
          )}
          <Button
            label="가입하기"
            variant="brand"
            loading={form.isSubmitting}
            disabled={form.verification.step !== 'verified'}
            style={styles.submit}
            onPress={() => void form.submit()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  content: { paddingTop: spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  footer: { gap: spacing.md, paddingTop: spacing.md, paddingHorizontal: spacing.xl },
  submit: { height: size.buttonL },
}));
