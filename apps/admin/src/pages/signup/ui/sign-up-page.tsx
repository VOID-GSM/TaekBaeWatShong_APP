import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatInviteCodeInput, useSignUpForm } from '@/features/auth';
import { Button, makeStyles, TextField, TopBar, Typography } from '@/shared/ui';

/**
 * 이메일로 관리자 가입 — 로그인 화면·이메일 로그인 화면의 "이메일로 관리자 가입" 링크로 들어온다.
 * 이메일 인증 없이 바로 가입하고, 처음 등록하는 사람은 초대 코드가 필요하다. 성공하면 가드가 홈으로 보낸다.
 * 시안 없음 — 초대 코드 화면과 같은 입력·버튼으로 구성. 디자인 미대조.
 */
export function SignUpPage() {
  const styles = useStyles();
  const router = useRouter();
  const { form, submit, isSubmitting, error } = useSignUpForm();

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
      <TopBar title="관리자 가입" onBack={handleBack} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Typography variant="headingH1" accessibilityRole="header">
            이메일로 관리자 가입
          </Typography>

          <Controller
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                label="이름"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                textContentType="name"
                autoComplete="name"
                editable={!isSubmitting}
                returnKeyType="next"
              />
            )}
          />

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
                errorMessage={fieldState.error?.message}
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
              <View style={styles.field}>
                <TextField
                  label="비밀번호"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  errorMessage={fieldState.error?.message}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  autoComplete="new-password"
                  editable={!isSubmitting}
                  returnKeyType="next"
                />
                {fieldState.error === undefined && (
                  <Typography variant="caption" color="textSecondary">
                    8자 이상 입력해 주세요.
                  </Typography>
                )}
              </View>
            )}
          />

          <Controller
            control={form.control}
            name="passwordConfirm"
            render={({ field, fieldState }) => (
              <TextField
                label="비밀번호 확인"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                autoComplete="new-password"
                editable={!isSubmitting}
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={form.control}
            name="inviteCode"
            render={({ field, fieldState }) => (
              <View style={styles.field}>
                <TextField
                  label="초대 코드 (선택)"
                  placeholder="XXXX-XXXX"
                  value={field.value}
                  onChangeText={(text) => field.onChange(formatInviteCodeInput(text))}
                  onBlur={field.onBlur}
                  errorMessage={fieldState.error?.message}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="off"
                  editable={!isSubmitting}
                  returnKeyType="done"
                  onSubmitEditing={submit}
                />
                {fieldState.error === undefined && (
                  <Typography variant="caption" color="textSecondary">
                    처음 등록할 때 필요해요.
                  </Typography>
                )}
              </View>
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
            <Button
              label="가입하기"
              variant="brand"
              labelVariant="buttonL"
              loading={isSubmitting}
              onPress={submit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing['2xl'],
  },
  field: { gap: spacing.xs },
  actions: { gap: spacing.md, paddingTop: spacing.sm },
}));
