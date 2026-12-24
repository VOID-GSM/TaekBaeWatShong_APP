import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useAdminAuthStore } from '@/features/auth';
import { fontAssets } from '@/shared/ui';

import { AppProviders } from '../providers';

// 폰트와 저장된 세션을 읽을 때까지 스플래시를 유지한다.
void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const status = useAdminAuthStore((state) => state.status);

  // 폰트 로드가 실패해도 앱은 시스템 폰트로 띄운다.
  const isReady = (fontsLoaded || fontError !== null) && status !== 'initializing';
  const isAuthenticated = status === 'authenticated';

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  // 로그인 중(status === 'loading')에는 로그인 화면을 그대로 둔다.
  // OAuth 콜백 딥링크는 +native-intent 가 앱이 떠 있으면 무시하고(지금 화면 유지), 콜드 스타트면 '/' 로 돌린다.
  return (
    <Stack>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        {/* 초대 코드로 처음 관리자 등록. 로그인 중에는 화면이 직접 스와이프 뒤로가기를 막는다. */}
        <Stack.Screen name="invite-code-login" options={{ headerShown: false }} />
        {/* 이메일 로그인과 초대 코드 이메일 등록. 로그인·등록 중에는 화면이 직접 스와이프 뒤로가기를 막는다. */}
        <Stack.Screen name="email-login" options={{ headerShown: false }} />
        <Stack.Screen name="email-signup" options={{ headerShown: false }} />
      </Stack.Protected>
      {/*
        가입 API·진입 조건이 정해지지 않은 미완성 화면이다. 배포 빌드에서는 딥링크로도 열리지 않게
        개발 빌드의 미인증 상태에서만 연다.
      */}
      <Stack.Protected guard={__DEV__ && !isAuthenticated}>
        <Stack.Screen name="signup" options={{ headerShown: false }} />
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
