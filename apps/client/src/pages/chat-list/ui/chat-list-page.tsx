import { ActivityIndicator, FlatList, View } from 'react-native';

import { ChatListItem, STAFF_NAME } from '@/entities/chat';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Button,
  EmptyState,
  GlassScreen,
  makeStyles,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

import { useChatList } from '../model/use-chat-list';

export interface ChatListPageProps {
  onOpenRoom: (roomId: number) => void;
  /** 챗봇 상담 화면을 연다(학생만). */
  onOpenChatbot: () => void;
}

/** 학생·선생님 채팅 목록. 방을 누르면 채팅방으로 들어간다. */
export function ChatListPage({ onOpenRoom, onOpenChatbot }: ChatListPageProps) {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors } = useTheme();
  const {
    rooms,
    hasStaffRoom,
    canUseChatbot,
    isPending,
    error,
    refetch,
    startStaffChat,
    isStarting,
    startError,
  } = useChatList();
  // 학생은 늘 챗봇 상담을 맨 위에, 선생님은 학생생활안전부와의 방이 없을 때만 문의하기를 보여 준다.
  const showStart = canUseChatbot || !hasStaffRoom;

  const handleStartStaffChat = async () => {
    // 실패 문구는 startError 로 보여 준다.
    const roomId = await startStaffChat().catch(() => null);
    if (roomId !== null) onOpenRoom(roomId);
  };

  const renderBody = () => {
    // 백그라운드 재조회가 실패해도 기존 목록이 있으면 목록을 우선 보여 준다.
    if (rooms.length === 0 && isPending) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textBrand} accessibilityLabel="채팅 목록 불러오는 중" />
        </View>
      );
    }

    if (rooms.length === 0 && error) {
      return (
        <EmptyState
          style={styles.center}
          pose="sit"
          alert
          title="채팅 목록을 불러오지 못했어요."
          description={error.message}
          action={
            <Button
              label="다시 시도"
              variant="outline"
              size="m"
              onPress={() => void refetch()}
              style={styles.retry}
            />
          }
        />
      );
    }

    return (
      <FlatList
        data={rooms}
        keyExtractor={(room) => String(room.id)}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        renderItem={({ item }) => <ChatListItem room={item} onPress={() => onOpenRoom(item.id)} />}
        // 학생은 챗봇 상담을, 선생님은 학생생활안전부와의 방이 아직 없으면 문의하기를 맨 위에 둔다.
        ListHeaderComponent={
          canUseChatbot ? (
            <View style={styles.start}>
              <Typography variant="sectionTitle">궁금한 점이 있나요?</Typography>
              <Typography color="textSecondary">
                택배·분실 문의는 챗봇이 먼저 도와드려요. 해결이 어려우면 담당자와 연결해 드려요.
              </Typography>
              <Button label="챗봇에게 물어보기" variant="brand" onPress={onOpenChatbot} />
            </View>
          ) : hasStaffRoom ? undefined : (
            <View style={styles.start}>
              <Typography variant="sectionTitle">궁금한 점이 있나요?</Typography>
              <Typography color="textSecondary">
                {`택배 분실·방치 등 궁금한 점은 ${STAFF_NAME}에 물어보세요.`}
              </Typography>
              {startError !== null && (
                <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                  {startError.message}
                </Typography>
              )}
              <Button
                label={`${STAFF_NAME}에 문의하기`}
                variant="brand"
                loading={isStarting}
                onPress={() => void handleStartStaffChat()}
              />
            </View>
          )
        }
        ListEmptyComponent={
          showStart ? <EmptyState style={styles.empty} title="아직 채팅이 없어요" /> : undefined
        }
      />
    );
  };

  return (
    // 아래 SafeArea 여백은 하단 탭 바가 맡는다.
    <GlassScreen style={styles.screen} glass={glass} header={<TopBar title="채팅" />}>
      {renderBody()}
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    gap: spacing.smPlus,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  start: {
    gap: spacing.sm,
    padding: spacing.xl,
    marginBottom: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.bgBrandSofter,
  },
  empty: { paddingTop: spacing['2xl'] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  retry: { alignSelf: 'stretch' },
}));
