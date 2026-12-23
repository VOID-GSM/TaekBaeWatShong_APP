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
  const form = useEmailSignUpForm();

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
