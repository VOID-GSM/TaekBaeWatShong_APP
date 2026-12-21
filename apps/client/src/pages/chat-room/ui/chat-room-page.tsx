import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  SectionList,
  type SectionListRenderItem,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ChatBubble,
  type ChatBubbleItem,
  type ChatBubbleSender,
  ChatDateDivider,
  toChatBubbleItems,
  toPartnerDisplay,
  useActiveChatRoom,
} from '@/entities/chat';
import { useBlockChatUser } from '@/features/block-chat-user';
import { ReportMessageSheet, useReportChatMessage } from '@/features/report-chat-message';
import { ChatInputBar, ChatInputNotice } from '@/features/send-chat-message';
import { useScreenFocused, useStickToBottom } from '@/shared/hooks';
import { ActionSheet, Button, EmptyState, makeStyles, Typography, useTheme } from '@/shared/ui';

import { useChatRoom } from '../model/use-chat-room';
import { ChatRoomHeader } from './chat-room-header';

export interface ChatRoomPageProps {
  roomId: number;
  onBack: () => void;
}

const WITHDRAWN_PARTNER_NOTICE = '탈퇴한 사용자와는 채팅할 수 없어요';
const BLOCKED_PARTNER_NOTICE = '차단한 사용자예요. 오른쪽 위 메뉴에서 차단을 해제할 수 있어요';

interface DateSection {
  date: string;
  data: ChatBubbleItem[];
}

/** 학생·선생님의 1:1 채팅방 (시안 C11). 채팅 목록에서 들어온다. */
export function ChatRoomPage({ roomId, onBack }: ChatRoomPageProps) {
  const styles = useStyles();
  // 탭 화면 안이라 아래 inset 은 떠 있는 탭 바 높이다(키보드가 떠 있으면 0).
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const listRef = useRef<SectionList<ChatBubbleItem, DateSection>>(null);
  const isFocused = useScreenFocused();
  // 보고 있는 방의 새 메시지는 배너로 알리지 않는다.
  useActiveChatRoom(roomId, isFocused);
  const { room, sections, isPending, error, send, refetch } = useChatRoom(roomId, isFocused);
  const partner = useMemo(
    () => (room ? toPartnerDisplay(room.partner, room.type) : undefined),
    [room],
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const reportMessage = useReportChatMessage();
  const { open: openReport } = reportMessage;
  const isBlocked = partner?.blocked === true;
  const blockUser = useBlockChatUser({ partnerId: room?.partner.id, roomId, blocked: isBlocked });
  // 학생생활안전부는 운영 창구라 차단하지 않는다(메시지 신고는 된다). 탈퇴한 상대는 차단할 대상이 없다.
  const canBlock = partner !== undefined && !partner.isStaff && !partner.withdrawn;

  const listSections = useMemo<DateSection[]>(
    () =>
      sections.map((section) => ({
        date: section.date,
        data: toChatBubbleItems(section.messages),
      })),
    [sections],
  );
  const sender = useMemo<ChatBubbleSender | undefined>(
    () => partner && { name: partner.name, isStaff: partner.isStaff },
    [partner],
  );
  const renderItem = useCallback<SectionListRenderItem<ChatBubbleItem, DateSection>>(
    ({ item }) => (
      <ChatBubble
        item={item}
        sender={sender}
        // 상대 메시지는 길게 눌러 신고한다(App Store 심사 지침 1.2).
        onLongPress={item.message.isMine ? undefined : () => openReport(item.message.id)}
      />
    ),
    [sender, openReport],
  );

  // scrollToLocation 은 아직 렌더되지 않은 항목(getItemLayout 없음)으로는 실패하므로,
  // 스크롤 뷰를 직접 끝까지 내린다.
  const scrollToEnd = () => {
    if (listSections.length === 0) return;
    listRef.current?.getScrollResponder()?.scrollToEnd({ animated: true });
  };
  const stickToBottom = useStickToBottom(scrollToEnd);

  const handleSend = useCallback(
    async (content: string) => {
      setSendError(null);
      // 본인이 보낸 메시지는 이전 대화를 보던 중이어도 맨 아래로 내려 보여 준다.
      stickToBottom.scrollOnNextChange();
      try {
        await send(content);
      } catch (cause) {
        stickToBottom.scrollOnNextChange(false);
        setSendError(cause instanceof Error ? cause.message : '');
        // 입력창이 내용을 지우지 않도록 실패를 그대로 넘긴다.
        throw cause;
      }
    },
    [send, stickToBottom],
  );

  const renderBody = () => {
    if (isPending) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textBrand} accessibilityLabel="대화 불러오는 중" />
        </View>
      );
    }
    if (error) {
      return (
        <View style={[styles.center, styles.message]}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            대화를 불러오지 못했어요.
          </Typography>
          <Typography color="textSecondary" align="center">
            {error.message}
          </Typography>
          <Button
            label="다시 시도"
            variant="outline"
            size="m"
            onPress={refetch}
            style={styles.retry}
          />
        </View>
      );
    }
    return (
      <SectionList
        ref={listRef}
        sections={listSections}
        keyExtractor={(item) => String(item.message.id)}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <ChatDateDivider label={section.date} style={styles.dateDivider} />
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.content, listSections.length === 0 && styles.grow]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EmptyState
            pose={partner?.isStaff ? 'sit' : 'sleep'}
            title={partner?.isStaff ? '궁금한 점을 남겨 주세요' : '아직 주고받은 메시지가 없어요'}
          />
        }
        // 새 메시지가 붙으면 바닥 근처에 있을 때(또는 본인이 보낸 직후)만 맨 아래로 내린다.
        onContentSizeChange={stickToBottom.onContentSizeChange}
        // 키보드가 열려 목록이 줄어도 보던 마지막 메시지가 입력창 뒤로 숨지 않게 한다.
        onLayout={stickToBottom.onLayout}
        onScrollEndDrag={stickToBottom.onScrollEnd}
        onMomentumScrollEnd={stickToBottom.onScrollEnd}
      />
    );
  };

  const canSend = !isPending && error === null;
  const isWithdrawn = partner?.withdrawn === true;

  return (
    // 아래 여백은 입력창 영역이 탭 바 높이만큼 둔다.
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ChatRoomHeader
        partner={partner}
        onBack={onBack}
        onOpenMenu={canBlock ? () => setMenuOpen(true) : undefined}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        // Android 도 edge-to-edge 가 강제라 adjustResize 로 창이 줄지 않는다 — 두 플랫폼 모두 padding.
        behavior="padding"
      >
        {renderBody()}
        {reportMessage.notice !== null && (
          <Typography
            variant="caption"
            color={reportMessage.notice.tone === 'error' ? 'textDanger' : 'textSecondary'}
            accessibilityRole="alert"
            style={styles.sendError}
          >
            {reportMessage.notice.message}
          </Typography>
        )}
        {blockUser.error !== null && (
          <Typography
            variant="caption"
            color="textDanger"
            accessibilityRole="alert"
            style={styles.sendError}
          >
            {blockUser.error}
          </Typography>
        )}
        {sendError !== null && !isWithdrawn && !isBlocked && (
          <Typography
            variant="caption"
            color="textDanger"
            accessibilityRole="alert"
            style={styles.sendError}
          >
            {`메시지를 보내지 못했어요. ${sendError}`}
          </Typography>
        )}
        <View style={[styles.inputArea, { paddingBottom: insets.bottom }]}>
          {isWithdrawn ? (
            // 탈퇴한 상대와의 대화는 읽기만 할 수 있다(서버도 전송을 403 으로 막는다).
            <ChatInputNotice message={WITHDRAWN_PARTNER_NOTICE} />
          ) : isBlocked ? (
            // 차단한 상대에게는 보낼 수 없다(서버도 403 으로 막는다).
            <ChatInputNotice message={BLOCKED_PARTNER_NOTICE} />
          ) : (
            <ChatInputBar onSend={handleSend} disabled={!canSend} />
          )}
        </View>
      </KeyboardAvoidingView>
      <ActionSheet
        visible={isMenuOpen}
        options={[
          isBlocked
            ? { label: '차단 해제', onPress: () => void blockUser.toggle() }
            : { label: '차단하기', tone: 'danger', onPress: () => void blockUser.toggle() },
        ]}
        onClose={() => setMenuOpen(false)}
      />
      <ReportMessageSheet
        visible={reportMessage.isOpen}
        messageId={reportMessage.targetId}
        onSelect={reportMessage.report}
        onClose={reportMessage.close}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  // 입력창 배경을 떠 있는 탭 바 뒤까지 이어 메시지가 탭 바 사이로 비치지 않게 한다.
  inputArea: { backgroundColor: colors.bgApp },
  // 말풍선 사이 간격은 묶음(같은 사람의 연속 메시지)에 따라 말풍선이 정한다.
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  dateDivider: { marginTop: spacing.lg },
  grow: { flexGrow: 1, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
  sendError: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
}));
