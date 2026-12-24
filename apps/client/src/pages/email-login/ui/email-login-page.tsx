import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmailLoginForm, useEmailLoginForm } from '@/features/auth';
import { useGoBack } from '@/shared/hooks';
import { Button, makeStyles, ScreenHeader, Typography, useTheme } from '@/shared/ui';

/** 이메일·비밀번호 로그인 화면. 로그인되면 라우트 가드가 다음 화면으로 보낸다. */
export function EmailLoginPage() {
  const styles = useStyles();
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  const router = useRouter();
  // 회원가입 화면이 "가입은 됐지만 로그인하지 못한" 경우 이메일과 함께 보낸다.
  const params = useLocalSearchParams<{ email?: string; signedUp?: string }>();
  const form = useEmailLoginForm({ initialEmail: params.email });
  const signedUpNotice = params.signedUp === '1' && form.submitError === null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="이메일로 로그인" onBack={goBack} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <EmailLoginForm form={form} />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          {signedUpNotice && (
            <Typography
              variant="caption"
              color="textSecondary"
              align="center"
              accessibilityRole="alert"
            >
              가입은 완료됐어요. 가입한 이메일과 비밀번호로 로그인해 주세요.
            </Typography>
          )}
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
            label="로그인"
            variant="brand"
            loading={form.isSubmitting}
            style={styles.submit}
            onPress={form.submit}
          />
          <Button
            label="계정이 없나요? 이메일로 회원가입"
            variant="neutral"
            size="m"
            onPress={() => router.replace('/email-signup')}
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
