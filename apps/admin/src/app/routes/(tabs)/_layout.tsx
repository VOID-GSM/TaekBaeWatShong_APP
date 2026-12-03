import { CHAT_POLL_INTERVAL, chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useCallback } from 'react';
import { StyleSheet } from 'react-native';

import { useOpenLostReportCount } from '@/entities/lost-report';
import { IncomingChatBanner, useIncomingChatAlert } from '@/features/incoming-chat-alert';
import { usePushNotificationHandling } from '@/features/push-notification';
import { chatXml } from '@/shared/assets/chat';
import { flagXml } from '@/shared/assets/flag';
import { homeXml } from '@/shared/assets/home';
import { qrXml } from '@/shared/assets/qr';
import { scanBarcodeXml } from '@/shared/assets/scan-barcode';
import { MainTabBar, MainTabButton } from '@/widgets/main-tab-bar';

/** 홈 탭 스택에서 홈 위에 쌓이는 화면. */
const HOME_STACK_PATHS = ['/zone', '/notifications'];

export default function TabsLayout() {
  // 신고 탭과 같은 쿼리를 써서, 목록을 새로고침하면 점도 함께 갱신된다.
  // 빨간 점은 "확인하지 않은 신고"가 아니라 "아직 채팅을 시작하지 않은 신고가 있다"는 뜻이다(읽음 여부는 서버에 없다).
  const hasNewReports = (useOpenLostReportCount() ?? 0) > 0;
  // 채팅 목록 화면과 같은 쿼리. 다른 탭에 있어도 새 메시지를 알 수 있게 폴링한다.
  const { data: chatRooms } = useQuery({
    ...chatQueries.rooms(),
    refetchInterval: CHAT_POLL_INTERVAL.rooms,
  });

  const router = useRouter();
  const pathname = usePathname();

  // 채팅 목록에서는 새 메시지가 목록에 바로 보이므로 배너를 띄우지 않는다. 보고 있는 방은 훅이 거른다.
  const incomingChat = useIncomingChatAlert(chatRooms?.rooms, {
    suppressed: pathname === '/chats',
  });
  const openChatRoom = useCallback(
    (roomId: number) =>
      router.navigate({ pathname: '/chats/[roomId]', params: { roomId: String(roomId) } }),
    [router],
  );

  // 탭 레이아웃은 로그인한 동안만 마운트된다. 그래서 로그인 전에 누른 알림은 로그인한 뒤 이동한다.
  // 채팅 알림은 그 채팅방으로, 그 밖의 알림은 홈 탭의 알림 화면으로 보낸다.
  const openNotifications = useCallback(() => router.navigate('/notifications'), [router]);
  usePushNotificationHandling(openNotifications, openChatRoom);

  // 이미 홈 탭에 있으면 탭을 눌러도 이동하지 않으므로, 홈 안쪽 화면에서는 홈으로 되돌린다.
  const handleHomePress = () => {
    if (HOME_STACK_PATHS.includes(pathname)) router.dismissTo('/');
  };

  return (
    <Tabs style={{ flex: 1 }}>
      {/* TabSlot 기본 스타일은 줄어들지 않아(flexShrink: 0) 내용이 길면 탭 바가 화면 밖으로 밀린다. */}
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <MainTabBar>
          <TabTrigger name="(home)" href="/" onPress={handleHomePress} asChild>
            <MainTabButton icon={homeXml} label="홈" />
          </TabTrigger>
          <TabTrigger name="reports" href="/reports" asChild>
            <MainTabButton icon={flagXml} label="신고" showDot={hasNewReports} />
          </TabTrigger>
          <TabTrigger name="scan" href="/scan" asChild>
            <MainTabButton icon={scanBarcodeXml} label="택배 스캔" />
          </TabTrigger>
          <TabTrigger name="qr" href="/qr" asChild>
            <MainTabButton icon={qrXml} label="QR 코드" />
          </TabTrigger>
          {/* 채팅 목록 → 채팅방은 탭 안의 스택(chats/_layout)이라 채팅방에서도 탭 바가 보인다. */}
          <TabTrigger name="chats" href="/chats" asChild>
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
  // 탭 바를 뺀 나머지 높이만 차지하게 해서, 넘치는 내용은 각 화면의 ScrollView 가 스크롤한다.
  // TabSlot 기본값(flexShrink: 0)을 덮어쓰려면 flex 축약형이 아니라 개별 속성으로 줘야 한다.
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
});
