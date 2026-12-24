import { CHAT_POLL_INTERVAL, chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { BlurTargetView } from 'expo-blur';
import { usePathname, useRouter } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { type ComponentRef, useCallback, useMemo, useRef } from 'react';
import { StyleSheet, type View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChatRealtimeConnected } from '@/entities/chat';
import { IncomingChatBanner, useIncomingChatAlert } from '@/features/incoming-chat-alert';
import {
  type PushNotificationData,
  usePushNotificationHandling,
} from '@/features/push-notification';
import { chatXml } from '@/shared/assets/chat';
import { homeXml } from '@/shared/assets/home';
import { packagePlusXml } from '@/shared/assets/package-plus';
import { qrXml } from '@/shared/assets/qr';
import { MainTabBar, MainTabButton, useMainTabBarInset } from '@/widgets/main-tab-bar';

export default function TabsLayout() {
  const router = useRouter();
  // 채팅 목록 화면과 같은 쿼리. 채팅 푸시가 없어, 다른 탭에 있어도 관리자 답장을 알 수 있게 폴링한다 (admin 과 동일).
  // 실시간 연결 중에는 이벤트로 받으므로 느리게만 폴링한다.
  const isRealtimeConnected = useChatRealtimeConnected();
  const { data: chatRooms } = useQuery({
    ...chatQueries.rooms(),
    refetchInterval: isRealtimeConnected ? CHAT_POLL_INTERVAL.connected : CHAT_POLL_INTERVAL.rooms,
  });
  // 채팅 목록에서는 새 메시지가 목록에 바로 보이므로 배너를 띄우지 않는다. 보고 있는 방은 훅이 거른다.
  const pathname = usePathname();
  const incomingChat = useIncomingChatAlert(chatRooms?.rooms, { suppressed: pathname === '/chat' });
  const openChatRoom = useCallback(
    (roomId: number) =>
      router.navigate({ pathname: '/chat/[roomId]', params: { roomId: String(roomId) } }),
    [router],
  );

  // 탭 레이아웃은 로그인한 동안만 마운트된다. 그래서 로그인 전에 누른 알림은 로그인한 뒤 이동한다.
  // 사용자용 택배 상세 화면이 없어, 택배 알림은 홈 목록에서 그 택배를 찾아 보여 준다(알림 화면에서 누를 때와 같다).
  // 택배가 없는 알림은 알림 화면(탭 밖 스택 화면)으로 보낸다.
  const openNotification = useCallback(
    ({ parcelId }: PushNotificationData) => {
      if (parcelId != null) {
        router.navigate({ pathname: '/', params: { parcelId: String(parcelId) } });
      } else {
        router.navigate('/notifications');
      }
    },
    [router],
  );
  usePushNotificationHandling(openNotification);

  // 탭 바는 화면 위에 떠 있어 탭 화면이 그 뒤까지 그려진다. 탭 화면 안에서는 SafeArea 아래 inset 을
  // 탭 바가 차지하는 높이로 바꿔, 화면들이 useSafeAreaInsets().bottom 만큼 끝 여백을 두게 한다
  // (iOS UITabBarController 의 additionalSafeAreaInsets 와 같은 방식).
  const insets = useSafeAreaInsets();
  const tabBarInset = useMainTabBarInset();
  const slotInsets = useMemo(() => ({ ...insets, bottom: tabBarInset }), [insets, tabBarInset]);
  // Android 블러는 흐리게 할 화면을 BlurTargetView 로 지정해야 한다.
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);

  return (
    <Tabs style={{ flex: 1 }}>
      <BlurTargetView ref={blurTargetRef} style={styles.slot}>
        <SafeAreaInsetsContext.Provider value={slotInsets}>
          {/* TabSlot 기본 스타일은 줄어들지 않아(flexShrink: 0) 내용이 길면 화면 밖으로 넘친다. */}
          <TabSlot style={styles.slot} />
        </SafeAreaInsetsContext.Provider>
      </BlurTargetView>
      <TabList asChild>
        <MainTabBar blurTarget={blurTargetRef}>
          <TabTrigger name="index" href="/" asChild>
            <MainTabButton icon={homeXml} label="홈" />
          </TabTrigger>
          <TabTrigger name="register" href="/register" asChild>
            <MainTabButton icon={packagePlusXml} label="택배 등록" />
          </TabTrigger>
          <TabTrigger name="pickup" href="/pickup" asChild>
            <MainTabButton icon={qrXml} label="택배 회수" />
          </TabTrigger>
          {/* 채팅 목록 → 채팅방을 탭 안 스택으로 둔다. 시안(C11)에서 채팅방에도 탭 바가 보인다. */}
          <TabTrigger name="chat" href="/chat" asChild>
            <MainTabButton
              icon={chatXml}
              label="채팅"
              badgeCount={chatRooms?.totalUnreadCount ?? 0}
            />
          </TabTrigger>
        </MainTabBar>
      </TabList>
      <IncomingChatBanner
        alert={incomingChat.alert}
        onOpen={openChatRoom}
        onDismiss={incomingChat.dismiss}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  // 화면 전체를 차지하고(탭 바는 그 위에 뜬다), 넘치는 내용은 각 화면의 ScrollView 가 스크롤한다.
  // TabSlot 기본값(flexShrink: 0)을 덮어쓰려면 flex 축약형이 아니라 개별 속성으로 줘야 한다.
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
});
