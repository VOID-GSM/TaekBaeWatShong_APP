import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminEmailSignUpForm, useAdminEmailSignUpForm } from '@/features/auth';
import { useBlockLeave } from '@/shared/hooks';
import { Button, makeStyles, TopBar, Typography } from '@/shared/ui';

/**
 * 초대 코드로 이메일 관리자 등록 — 이메일 로그인 화면과 초대 코드 화면에서 들어온다(초대 코드 화면은 코드를 넘겨 준다).
 * 성공하면 바로 로그인되어 가드가 홈으로 보낸다.
 * 시안 없음 — 초대 코드 화면과 같은 구성. 디자인 미대조.
 */
export function EmailSignUpPage() {
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ inviteCode?: string }>();
  const form = useAdminEmailSignUpForm({ initialInviteCode: params.inviteCode });

  // 등록 중에는 화면을 벗어나지 못하게 한다 — 코드 인원이 줄어든 뒤 결과를 못 보는 일이 없게.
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
      <TopBar title="이메일로 등록" onBack={handleBack} />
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
            <Typography variant="headingH1">초대 코드와 계정 정보를 입력해 주세요</Typography>
            <Typography variant="bodyM" color="textSecondary">
              이미 이메일로 가입한 계정이 있다면 그 이메일과 비밀번호를 입력해 주세요. 이름과
              비밀번호는 바뀌지 않아요.
            </Typography>
          </View>

          <AdminEmailSignUpForm form={form} />

          <View style={styles.actions}>
            <Button
              label="등록하고 로그인"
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, size, spacing }) => ({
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
}));
