import { Stack } from 'expo-router';

// 딥링크로 /notifications 등에 바로 들어와도 뒤로가기가 홈으로 가게 한다.
export const unstable_settings = { initialRouteName: 'index' };

/** 홈 탭 안의 스택 — 홈 → 알림, 설정 → 관리자 초대. 탭 바는 그대로 보인다. */
export default function HomeLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
