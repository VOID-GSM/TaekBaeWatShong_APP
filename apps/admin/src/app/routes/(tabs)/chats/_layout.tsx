import { Stack } from 'expo-router';

import { StaffOnly } from '@/features/auth';

// 신고 탭에서 채팅방으로 바로 들어와도(withAnchor) 스택 밑에 목록을 깔아, 뒤로가기·채팅 탭이 목록으로 가게 한다.
export const unstable_settings = { initialRouteName: 'index' };

// 채팅 목록 → 채팅방을 탭 안에서 스택으로 쌓아, 채팅방에서도 하단 탭 바가 보이게 한다.
// 택배기사는 채팅을 쓸 수 없어(SERVER#66) 홈으로 돌려보낸다.
export default function ChatsLayout() {
  return (
    <StaffOnly>
      <Stack screenOptions={{ headerShown: false }} />
    </StaffOnly>
  );
}
