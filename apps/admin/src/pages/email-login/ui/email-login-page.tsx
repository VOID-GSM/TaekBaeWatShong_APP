import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAdminEmailLogin } from '@/features/auth';
import { Button, makeStyles, TextField, TopBar, Typography } from '@/shared/ui';

/**
 * 관리자 이메일 로그인 — 로그인 화면의 "이메일로 로그인" 버튼으로 들어온다. 성공하면 가드가 홈으로 보낸다.
 * 시안 없음 — 초대 코드 화면과 같은 입력·버튼으로 구성. 디자인 미대조.
 */
export function EmailLoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const { form, submit, isSubmitting, error } = useAdminEmailLogin();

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
      <TopBar title="이메일 로그인" onBack={handleBack} />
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
            관리자 계정으로 로그인해 주세요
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
              <TextField
                label="비밀번호"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorMessage={fieldState.error?.message}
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
            <Button
              label="로그인"
              variant="dark"
              labelVariant="buttonL"
              loading={isSubmitting}
              onPress={submit}
            />
            <Pressable
              accessibilityRole="link"
              accessibilityState={{ disabled: isSubmitting }}
              disabled={isSubmitting}
              onPress={() => router.replace('/signup')}
              style={({ pressed }) => [
                styles.link,
                pressed && styles.pressed,
                isSubmitting && styles.disabled,
              ]}
            >
              <Typography variant="bodyMStrong" color="textBrand">
                이메일로 관리자 가입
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
