import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  OAuthLoginButtons,
  type OAuthProvider,
  useAdminAuthStore,
  useAdminLogin,
  useInviteCodeInput,
} from '@/features/auth';
import { useBlockLeave } from '@/shared/hooks';
import { makeStyles, TextField, TopBar, Typography } from '@/shared/ui';

/**
 * 초대 코드로 처음 관리자 등록 — 로그인 화면의 링크로 들어온다.
 * 코드를 넣고 소셜 로그인을 하면 서버가 관리자로 등록한다. 성공하면 가드가 홈으로 보낸다.
 * 시안 없음 — 로그인 화면과 같은 버튼으로 구성. 디자인 미대조.
 */
export function InviteCodeLoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const setError = useAdminAuthStore((state) => state.setError);
  const input = useInviteCodeInput();
  const { isLoading, pendingProvider, error, login } = useAdminLogin();

  // 스토어 error 는 한 칸이라, 로그인 화면의 실패 문구가 넘어오거나 여기 문구가 로그인 화면으로 넘어가지 않게 한다.
  // 로그인 화면의 "초대 코드로 처음 등록하기를 눌러 주세요" 안내도 이 화면에 들어오면 할 일을 다 했으므로 지운다.
  useEffect(() => {
    setError(null);
    return () => setError(null);
  }, [setError]);

  // 로그인 중(브라우저가 열려 있는 동안)에는 화면을 벗어나지 못하게 한다.
  useBlockLeave(isLoading);

  const handleBack = () => {
    if (isLoading) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  const handleLogin = (provider: OAuthProvider) => {
    if (!input.isComplete) return;
    login(provider, { inviteCode: input.normalizedCode });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <TopBar title="초대 코드로 등록" onBack={handleBack} />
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
            <Typography variant="headingH1">초대 코드를 입력해 주세요</Typography>
          </View>

          <TextField
            label="초대 코드"
            placeholder="XXXX-XXXX"
            value={input.code}
            onChangeText={input.onChangeText}
            onSelectionChange={input.onSelectionChange}
            errorMessage={input.formatError ?? undefined}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            editable={!isLoading}
            returnKeyType="done"
          />

          <View style={styles.actions}>
            <OAuthLoginButtons
              onLogin={handleLogin}
              disabled={isLoading || !input.isComplete}
              pendingProvider={pendingProvider}
              error={error}
              footer={
                // 소셜 계정 대신 이메일·비밀번호로 등록한다. 입력한 코드를 그대로 넘긴다.
                <Pressable
                  accessibilityRole="link"
                  accessibilityState={{ disabled: isLoading }}
                  disabled={isLoading}
                  onPress={() =>
                    router.push({
                      pathname: '/email-signup',
                      params: { inviteCode: input.normalizedCode },
                    })
                  }
                  style={({ pressed }) => [
                    styles.link,
                    pressed && styles.pressed,
                    isLoading && styles.disabled,
                  ]}
                >
                  <Typography variant="bodyMStrong" color="textBrand">
                    이메일로 등록하기
                  </Typography>
                </Pressable>
              }
            />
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
  actions: { paddingTop: spacing.sm },
  link: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
