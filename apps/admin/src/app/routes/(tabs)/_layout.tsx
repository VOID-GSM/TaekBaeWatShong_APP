import { CHAT_POLL_INTERVAL, chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { BlurTargetView } from 'expo-blur';
import { usePathname, useRouter } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { type ComponentRef, useCallback, useMemo, useRef } from 'react';
import { StyleSheet, type View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOpenLostReportCount } from '@/entities/lost-report';
import { useIsVoidTeamAdmin } from '@/features/auth';
import { IncomingChatBanner, useIncomingChatAlert } from '@/features/incoming-chat-alert';
import { alertXml } from '@/shared/assets/alert';
import { chatXml } from '@/shared/assets/chat';
import { flagXml } from '@/shared/assets/flag';
import { homeXml } from '@/shared/assets/home';
import { mapXml } from '@/shared/assets/map';
import { MainTabBar, MainTabButton, useMainTabBarInset } from '@/widgets/main-tab-bar';

/**
 * 홈 탭을 누르면 홈으로 되돌릴 홈 스택 화면. 하위 경로(`/settings/licenses` 등)도 포함한다.
 * `/admin-invite` 는 넣지 않는다 — 발급한 코드는 다시 볼 수 없어, 복사하기 전에 홈 탭을 잘못 눌러 화면이 닫히지 않게 한다.
 */
const HOME_STACK_PATHS = ['/notifications', '/settings'];

export default function TabsLayout() {
  // VOID 팀 계정은 학생생활안전부 전용인 택배 위치·방치자·신고 탭을 숨기고 신고 조회도 보내지 않는다(채팅은 쓴다).
  const isVoidTeam = useIsVoidTeamAdmin();
  // 신고 탭과 같은 쿼리를 써서, 목록을 새로고침하면 점도 함께 갱신된다.
  // 빨간 점은 "확인하지 않은 신고"가 아니라 "아직 채팅을 시작하지 않은 신고가 있다"는 뜻이다(읽음 여부는 서버에 없다).
  const hasNewReports = (useOpenLostReportCount({ enabled: !isVoidTeam }) ?? 0) > 0;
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

  // 이미 홈 탭에 있으면 탭을 눌러도 이동하지 않으므로, 홈 안쪽 화면에서는 홈으로 되돌린다.
  const handleHomePress = () => {
    const isHomeStack = HOME_STACK_PATHS.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
    if (isHomeStack) router.dismissTo('/');
  };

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
          {/* 홈을 가운데에 둔다: 택배 위치 · 방치자 | 홈 | 신고 · 채팅 */}
          {/* 숨길 탭도 TabTrigger 는 남겨 둔다 — 빼면 그 경로가 탭 라우트에서 빠진다. */}
          <TabTrigger name="zone" href="/zone" style={isVoidTeam && styles.hiddenTab} asChild>
            <MainTabButton icon={mapXml} label="택배 위치" />
          </TabTrigger>
          <TabTrigger name="overdue" href="/overdue" style={isVoidTeam && styles.hiddenTab} asChild>
            <MainTabButton icon={alertXml} label="방치자" />
          </TabTrigger>
          <TabTrigger name="(home)" href="/" onPress={handleHomePress} asChild>
            <MainTabButton icon={homeXml} label="홈" />
          </TabTrigger>
          <TabTrigger name="reports" href="/reports" style={isVoidTeam && styles.hiddenTab} asChild>
            <MainTabButton icon={flagXml} label="신고" showDot={hasNewReports} />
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
  // 화면 전체를 차지하고(탭 바는 그 위에 뜬다), 넘치는 내용은 각 화면의 ScrollView 가 스크롤한다.
  // TabSlot 기본값(flexShrink: 0)을 덮어쓰려면 flex 축약형이 아니라 개별 속성으로 줘야 한다.
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
  hiddenTab: { display: 'none' },
});
