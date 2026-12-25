import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { useTermsAgreementStore } from '@/features/agree-terms';
import { useAuthStore } from '@/features/auth';
import { fontAssets } from '@/shared/ui';

import { AppProviders } from '../providers';

/** 서버 없이 화면만 볼 때 로그인을 건너뛴다. 개발 빌드에서 .env 로 켤 때만 동작한다. */
const DEV_SKIP_AUTH = __DEV__ && process.env.EXPO_PUBLIC_DEV_SKIP_AUTH === 'true';

// 폰트와 저장된 세션을 읽을 때까지 스플래시를 유지한다.
void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const status = useAuthStore((state) => state.status);
  const termsStatus = useTermsAgreementStore((state) => state.status);
  const [hasBooted, setHasBooted] = useState(false);

  const isAuthenticated = status === 'authenticated' || DEV_SKIP_AUTH;
  // 로그인 직후 약관 동의 여부를 읽는 동안에는 아직 로그인 화면에 둔다.
  const isSignedIn = isAuthenticated && (termsStatus !== 'unknown' || DEV_SKIP_AUTH);
  const hasAgreedTerms = termsStatus === 'agreed' || DEV_SKIP_AUTH;

  // 폰트 로드가 실패해도 앱은 시스템 폰트로 띄운다.
  // 저장된 세션으로 시작하면 약관 동의 여부까지 읽고 스플래시를 내린다 — 로그인 화면이 잠깐 보이지 않게.
  const isBootReady =
    (fontsLoaded || fontError !== null) &&
    (status !== 'initializing' || DEV_SKIP_AUTH) &&
    (!isAuthenticated || isSignedIn);
  // 한 번 화면을 띄운 뒤에는 로그인 직후 약관 여부를 읽는 동안에도 내비게이터를 내리지 않는다.
  if (isBootReady && !hasBooted) setHasBooted(true);
  const isReady = hasBooted || isBootReady;

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  // 로그인 중(status === 'loading')에는 로그인 화면을 그대로 둔다.
  // OAuth 콜백 딥링크는 +native-intent 가 '/' 로 돌리고, 미인증이면 가드가 다시 /login 으로 보낸다.
  return (
    <Stack>
      <Stack.Protected guard={isSignedIn && hasAgreedTerms}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="report/[invoiceNumber]" options={{ headerShown: false }} />
        <Stack.Screen name="delegate/[invoiceNumber]" options={{ headerShown: false }} />
        <Stack.Screen name="delegated-parcels" options={{ headerShown: false }} />
        <Stack.Screen name="overdue-ranking" options={{ headerShown: false }} />
        {/* 하단 탭에서 빠져 홈 상단바 알림 아이콘으로만 들어온다. */}
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="settings/index" options={{ headerShown: false }} />
        <Stack.Screen name="settings/terms/[documentId]" options={{ headerShown: false }} />
        <Stack.Screen name="settings/licenses/index" options={{ headerShown: false }} />
        <Stack.Screen name="settings/licenses/[licenseId]" options={{ headerShown: false }} />
      </Stack.Protected>
      {/* 약관에 동의하기 전에는 이 화면만 열린다. 동의하면 가드가 홈으로 보낸다. */}
      <Stack.Protected guard={isSignedIn && !hasAgreedTerms}>
        <Stack.Screen name="terms" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="email-login" options={{ headerShown: false }} />
        <Stack.Screen name="email-signup" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      {/* 다크 시안이 없어 화면이 항상 밝은 배경이다. 다크 토큰이 생기면 auto 로 되돌린다. */}
      <StatusBar style="dark" />
      <RootNavigator />
    </AppProviders>
  );
}
