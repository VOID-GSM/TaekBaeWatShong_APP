import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatInviteCodeInput,
  isInviteCodeComplete,
  loginAdmin,
  normalizeInviteCode,
  type OAuthProvider,
  useAdminAuthStore,
} from '@/features/auth';
import { Button, GoogleIcon, makeStyles, TextField, TopBar, Typography } from '@/shared/ui';

/** 'XXXX-XXXX' 에서 하이픈 바로 앞 글자의 위치 (정규화한 코드 기준) */
const HYPHEN_INDEX = 4;

/**
 * 초대 코드로 처음 관리자 등록 — 로그인 화면의 링크로 들어온다.
 * 코드를 넣고 소셜 로그인을 하면 서버가 관리자로 등록한다. 성공하면 가드가 홈으로 보낸다.
 * 시안 없음 — 로그인 화면과 같은 버튼으로 구성. 디자인 미대조.
 */
export function InviteCodeLoginPage() {
  const styles = useStyles();
  const router = useRouter();
  const navigation = useNavigation();
  const status = useAdminAuthStore((state) => state.status);
  const error = useAdminAuthStore((state) => state.error);
  const setError = useAdminAuthStore((state) => state.setError);
  const [code, setCode] = useState('');
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);
  // 바뀌기 직전의 커서 위치. 하이픈을 지운 것인지, 하이픈 없는 코드를 붙여넣은 것인지 텍스트만으로는 구분할 수 없다.
  const selectionRef = useRef({ start: 0, end: 0 });
  const isLoading = status === 'loading';
  const isComplete = isInviteCodeComplete(code);

  // 로그인 화면의 실패 문구가 넘어오거나, 여기 문구가 로그인 화면으로 넘어가지 않게 한다.
  useEffect(() => {
    setError(null);
    return () => setError(null);
  }, [setError]);

  // 로그인 중(브라우저가 열려 있는 동안)에는 화면을 벗어나지 못하게 한다 — 스와이프·안드로이드 뒤로 버튼.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !isLoading });
    if (!isLoading) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [navigation, isLoading]);

  const handleBack = () => {
    if (isLoading) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/login');
    }
  };

  const handleChangeCode = (text: string) => {
    const next = formatInviteCodeInput(text);
    // 커서를 하이픈 바로 뒤에 두고 지우면 하이픈이 다시 붙어 지워지지 않으므로, 하이픈 앞 글자를 지운다.
    // 전체 선택 후 하이픈 없는 코드를 붙여넣은 경우는 선택 영역이 있어 여기에 걸리지 않는다.
    const { start, end } = selectionRef.current;
    const isHyphenBackspace =
      start === end &&
      end === HYPHEN_INDEX + 1 &&
      code[HYPHEN_INDEX] === '-' &&
      text === code.slice(0, HYPHEN_INDEX) + code.slice(HYPHEN_INDEX + 1);
    if (isHyphenBackspace) {
      const raw = normalizeInviteCode(code);
      setCode(formatInviteCodeInput(raw.slice(0, HYPHEN_INDEX - 1) + raw.slice(HYPHEN_INDEX)));
      return;
    }
    setCode(next);
  };

  const handleLogin = (provider: OAuthProvider) => {
    if (!isComplete) return;
    setPendingProvider(provider);
    // 실패 문구는 스토어의 error 로 표시한다. 취소는 error 를 남기지 않아 조용히 넘어간다.
    loginAdmin(provider, { inviteCode: normalizeInviteCode(code) })
      .catch(() => {})
      .finally(() => setPendingProvider(null));
  };

  const isDisabled = isLoading || !isComplete;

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
            <Typography color="textSecondary">
              처음 등록할 때만 필요해요. 이미 관리자라면 코드 없이 로그인하세요.
            </Typography>
          </View>

          <TextField
            label="초대 코드"
            placeholder="XXXX-XXXX"
            value={code}
            onChangeText={handleChangeCode}
            onSelectionChange={(event) => {
              selectionRef.current = event.nativeEvent.selection;
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            editable={!isLoading}
            returnKeyType="done"
          />

          <View style={styles.actions}>
            <View style={styles.option}>
              <Button
                label="DataGSM으로 계속하기"
                labelVariant="buttonL"
                loading={isLoading && pendingProvider === 'datagsm'}
                disabled={isDisabled}
                onPress={() => handleLogin('datagsm')}
              />
              <Typography variant="caption" color="textTertiary" align="center">
                학생생활안전부 선생님 · 관리자
              </Typography>
            </View>
            <View style={styles.option}>
              <Button
                label="Google로 계속하기"
                labelVariant="buttonL"
                leftIcon={<GoogleIcon />}
                loading={isLoading && pendingProvider === 'google'}
                disabled={isDisabled}
                onPress={() => handleLogin('google')}
              />
              <Typography variant="caption" color="textTertiary" align="center">
                택배 기사님
              </Typography>
            </View>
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgSurface },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: spacing['2xl'],
    paddingTop: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing['2xl'],
  },
  intro: { gap: spacing.sm },
  actions: { gap: spacing.mdPlus, paddingTop: spacing.sm },
  option: { gap: spacing.sm },
}));
