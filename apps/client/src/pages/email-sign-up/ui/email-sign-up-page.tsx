import { useRouter } from 'expo-router';
import { Controller, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type EmailSignUpStep, useEmailSignUp } from '@/features/auth';
import { Button, Chip, makeStyles, ScreenHeader, TextField, Typography } from '@/shared/ui';

const STEP_TITLES: Record<EmailSignUpStep, string> = {
  email: '이메일을 입력해 주세요',
  code: '인증번호를 입력해 주세요',
  profile: '가입 정보를 입력해 주세요',
};
const STEP_ORDER: EmailSignUpStep[] = ['email', 'code', 'profile'];

const ROLE_OPTIONS = [
  { value: 'STUDENT', label: '학생' },
  { value: 'TEACHER', label: '선생님' },
] as const;

/** 남은 초를 `m:ss` 로 */
function formatRemaining(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * 이메일 회원가입 — 이메일 인증(인증번호 받기 → 확인) 후 가입 정보를 받는다.
 * 한 화면에서 단계(step)에 따라 섹션을 바꿔 보여 준다. 가입에 성공하면 가드가 약관 화면으로 보낸다.
 * 시안 없음 — 기존 입력·버튼·칩 컴포넌트로 구성. 디자인 미대조.
 */
export function EmailSignUpPage() {
  const styles = useStyles();
  const router = useRouter();
  const {
    step,
    form,
    sendCode,
    isSending,
    resendIn,
    codeExpiresIn,
    confirmCode,
    isConfirming,
    submit,
    isSubmitting,
    changeEmail,
    error,
  } = useEmailSignUp();
  const email = useWatch({ control: form.control, name: 'email' });
  const role = useWatch({ control: form.control, name: 'role' });

  const isBusy = isSending || isConfirming || isSubmitting;
  const isCodeExpired = codeExpiresIn <= 0;
  const stepIndex = STEP_ORDER.indexOf(step) + 1;

  const handleBack = () => {
    if (isBusy) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  const errorText = error !== null && (
    <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
      {error}
    </Typography>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScreenHeader title="이메일 회원가입" onBack={handleBack} />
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
          <View style={styles.intro}>
            <Typography
              variant="caption"
              color="textSecondary"
              accessibilityLabel={`${STEP_ORDER.length}단계 중 ${stepIndex}단계`}
            >
              {`${stepIndex} / ${STEP_ORDER.length}`}
            </Typography>
            <Typography variant="headingH1" accessibilityRole="header">
              {STEP_TITLES[step]}
            </Typography>
          </View>

          {step === 'email' && (
            <>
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
                    editable={!isSending}
                    returnKeyType="done"
                    onSubmitEditing={sendCode}
                  />
                )}
              />
              <View style={styles.actions}>
                {errorText}
                <Button
                  label="인증번호 받기"
                  variant="dark"
                  loading={isSending}
                  onPress={sendCode}
                />
              </View>
            </>
          )}

          {step === 'code' && (
            <>
              <View style={styles.sentTo}>
                <Typography variant="bodyM" color="textSecondary" style={styles.flex}>
                  <Typography variant="bodyMStrong">{email}</Typography>
                  {'(으)로 인증번호를 보냈어요.'}
                </Typography>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isBusy }}
                  disabled={isBusy}
                  onPress={changeEmail}
                  style={({ pressed }) => [
                    styles.textButton,
                    pressed && styles.pressed,
                    isBusy && styles.disabled,
                  ]}
                >
                  <Typography variant="bodyMStrong" color="textBrand">
                    이메일 바꾸기
                  </Typography>
                </Pressable>
              </View>

              <Controller
                control={form.control}
                name="code"
                render={({ field, fieldState }) => (
                  <TextField
                    label="인증번호"
                    placeholder="6자리 숫자"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    helperText={
                      isCodeExpired
                        ? '인증번호가 만료됐어요. 다시 받아 주세요.'
                        : `남은 시간 ${formatRemaining(codeExpiresIn)}`
                    }
                    keyboardType="number-pad"
                    maxLength={6}
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    editable={!isConfirming}
                    returnKeyType="done"
                    onSubmitEditing={confirmCode}
                  />
                )}
              />

              <View style={styles.actions}>
                {errorText}
                <Button
                  label="확인"
                  variant="dark"
                  loading={isConfirming}
                  disabled={isCodeExpired || isSending}
                  onPress={confirmCode}
                />
                <Button
                  label={resendIn > 0 ? `인증번호 다시 받기 (${resendIn}초)` : '인증번호 다시 받기'}
                  variant="outline"
                  loading={isSending}
                  disabled={resendIn > 0 || isConfirming}
                  onPress={sendCode}
                />
              </View>
            </>
          )}

          {step === 'profile' && (
            <>
              <Controller
                control={form.control}
                name="role"
                render={({ field, fieldState }) => (
                  <View style={styles.field}>
                    <Typography
                      variant="bodyMStrong"
                      color="textSecondary"
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      구분
                    </Typography>
                    <View
                      style={styles.chips}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="구분"
                    >
                      {ROLE_OPTIONS.map((option) => (
                        <Chip
                          key={option.value}
                          label={option.label}
                          selected={field.value === option.value}
                          disabled={isSubmitting}
                          style={styles.chip}
                          onPress={() => field.onChange(option.value)}
                        />
                      ))}
                    </View>
                    {fieldState.error?.message !== undefined && (
                      <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                        {fieldState.error.message}
                      </Typography>
                    )}
                  </View>
                )}
              />

              <Controller
                control={form.control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextField
                    label="이름"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    textContentType="name"
                    autoComplete="name"
                    editable={!isSubmitting}
                    returnKeyType="next"
                  />
                )}
              />

              {role === 'STUDENT' && (
                <Controller
                  control={form.control}
                  name="studentNumber"
                  render={({ field, fieldState }) => (
                    <TextField
                      label="학번"
                      placeholder="예: 2104"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                      keyboardType="number-pad"
                      maxLength={4}
                      autoComplete="off"
                      editable={!isSubmitting}
                      returnKeyType="next"
                    />
                  )}
                />
              )}

              <Controller
                control={form.control}
                name="password"
                render={({ field, fieldState }) => (
                  <TextField
                    label="비밀번호"
                    helperText="8자 이상 입력해 주세요."
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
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
                name="passwordConfirm"
                render={({ field, fieldState }) => (
                  <TextField
                    label="비밀번호 확인"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="newPassword"
                    autoComplete="new-password"
                    editable={!isSubmitting}
                    returnKeyType="done"
                    onSubmitEditing={submit}
                  />
                )}
              />

              <View style={styles.actions}>
                {errorText}
                <Button label="가입하기" variant="dark" loading={isSubmitting} onPress={submit} />
                {/* 인증 후 30분이 지나 가입이 거절되면 화면 안에서 다시 인증할 수 있게 한다. */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isSubmitting }}
                  disabled={isSubmitting}
                  onPress={changeEmail}
                  style={({ pressed }) => [
                    styles.textButton,
                    styles.center,
                    pressed && styles.pressed,
                    isSubmitting && styles.disabled,
                  ]}
                >
                  <Typography variant="bodyMStrong" color="textBrand">
                    이메일 다시 인증하기
                  </Typography>
                </Pressable>
              </View>
            </>
          )}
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
  intro: { gap: spacing.xs },
  sentTo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // 글자 버튼도 최소 터치 영역(44)을 지킨다.
  textButton: { justifyContent: 'center', minHeight: size.touchTarget },
  center: { alignSelf: 'center', paddingHorizontal: spacing.md },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { flex: 1 },
  actions: { gap: spacing.md, paddingTop: spacing.sm },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
