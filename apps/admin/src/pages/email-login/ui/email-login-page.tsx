import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminEmailLoginForm, useAdminEmailLoginForm } from '@/features/auth';
import { useBlockLeave } from '@/shared/hooks';
import { Button, makeStyles, TopBar, Typography } from '@/shared/ui';

/**
 * 관리자 이메일 로그인 — 로그인 화면의 "이메일로 로그인"으로 들어온다. 성공하면 가드가 홈으로 보낸다.
 * 시안 없음 — 초대 코드 화면과 같은 구성. 디자인 미대조.
 */
export function EmailLoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const form = useAdminEmailLoginForm();

  // 로그인 중에는 화면을 벗어나지 못하게 한다 — 로그인 화면으로 돌아가 다른 로그인을 겹쳐 시작하지 않게.
  useBlockLeave(form.isSubmitting);

  const handleBack = () => {
    if (form.isSubmitting) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <TopBar title="이메일로 로그인" onBack={handleBack} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.intro}>
            <Typography variant="headingH1">관리자 계정으로 로그인해 주세요</Typography>
          </View>

          <AdminEmailLoginForm form={form} />

          <View style={styles.actions}>
            <Button
              label="로그인"
              variant="dark"
              labelVariant="buttonL"
              loading={form.isSubmitting}
              disabled={form.isSubmitting}
              onPress={form.submit}
              style={styles.button}
            />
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
            {/* 관리자로 처음 등록하는 사람은 초대 코드가 있어야 한다. */}
            <Pressable
              accessibilityRole="link"
              accessibilityState={{ disabled: form.isSubmitting }}
              disabled={form.isSubmitting}
              onPress={() => router.push('/email-signup')}
              style={({ pressed }) => [
                styles.link,
                pressed && styles.pressed,
                form.isSubmitting && styles.disabled,
              ]}
            >
              <Typography variant="bodyMStrong" color="textBrand">
                초대 코드로 이메일 등록하기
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
    gap: spacing['2xl'],
    paddingTop: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing['2xl'],
  },
  intro: { gap: spacing.sm },
  actions: { gap: spacing.smPlus, paddingTop: spacing.sm },
  button: { height: size.buttonL },
  link: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
