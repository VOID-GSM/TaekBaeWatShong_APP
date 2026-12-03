import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SectionList,
  type SectionListRenderItem,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ChatBubble,
  type ChatBubbleItem,
  type ChatBubbleSender,
  ChatDateDivider,
  toChatBubbleItems,
  toPartnerDisplay,
} from '@/entities/chat';
import { ChatInputBar } from '@/features/send-chat-message';
import { useScreenFocused, useStickToBottom } from '@/shared/hooks';
import { ActionSheet, Button, makeStyles, Typography, useTheme } from '@/shared/ui';

import { useChatRoom } from '../model/use-chat-room';
import { useMessageActions } from '../model/use-message-actions';
import { ChatRoomHeader } from './chat-room-header';

export interface ChatRoomPageProps {
  roomId: number;
  onBack: () => void;
}

interface DateSection {
  date: string;
  data: ChatBubbleItem[];
}

/** 학생·선생님의 1:1 채팅방 (시안 C11). 채팅 목록에서 들어온다. */
export function ChatRoomPage({ roomId, onBack }: ChatRoomPageProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const listRef = useRef<SectionList<ChatBubbleItem, DateSection>>(null);
  const isFocused = useScreenFocused();
  const { room, sections, isPending, error, send, edit, remove, refetch } = useChatRoom(
    roomId,
    isFocused,
  );
  // 전송·수정·삭제 실패 문구. 입력창 위에 보여 준다.
  const [sendError, setSendError] = useState<string | null>(null);
  const actions = useMessageActions({ send, edit, remove, onError: setSendError });
  const partner = useMemo(() => (room ? toPartnerDisplay(room.partner) : undefined), [room]);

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
  const { openMenu } = actions;
  const renderItem = useCallback<SectionListRenderItem<ChatBubbleItem, DateSection>>(
    ({ item }) => (
      <ChatBubble
        item={item}
        sender={sender}
        onLongPress={
          item.message.isMine && !item.message.isDeleted ? () => openMenu(item.message) : undefined
        }
      />
    ),
    [sender, openMenu],
  );

  // scrollToLocation 은 아직 렌더되지 않은 항목(getItemLayout 없음)으로는 실패하므로,
  // 스크롤 뷰를 직접 끝까지 내린다.
  const scrollToEnd = () => {
    if (listSections.length === 0) return;
    listRef.current?.getScrollResponder()?.scrollToEnd({ animated: true });
  };
  const stickToBottom = useStickToBottom(scrollToEnd);

  const { submit, editing } = actions;
  const handleSend = useCallback(
    async (content: string) => {
      setSendError(null);
      // 본인이 보낸 메시지는 이전 대화를 보던 중이어도 맨 아래로 내려 보여 준다. 수정은 제자리에서 바뀐다.
      if (!editing) stickToBottom.scrollOnNextChange();
      try {
        await submit(content);
      } catch (cause) {
        stickToBottom.scrollOnNextChange(false);
        const reason = cause instanceof Error ? cause.message : '';
        setSendError(
          `${editing ? '메시지를 수정하지 못했어요.' : '메시지를 보내지 못했어요.'} ${reason}`,
        );
        // 입력창이 내용을 지우지 않도록 실패를 그대로 넘긴다.
        throw cause;
      }
    },
    [submit, editing, stickToBottom],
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
          <Typography color="textTertiary" align="center">
            {partner?.isStaff ? '궁금한 점을 남겨 주세요' : '아직 주고받은 메시지가 없어요'}
          </Typography>
        }
        // 새 메시지가 붙으면 바닥 근처에 있을 때(또는 본인이 보낸 직후)만 맨 아래로 내린다.
        onContentSizeChange={stickToBottom.onContentSizeChange}
        onScrollEndDrag={stickToBottom.onScrollEnd}
        onMomentumScrollEnd={stickToBottom.onScrollEnd}
      />
    );
  };

  const canSend = !isPending && error === null;

  return (
    // 아래 SafeArea 여백은 하단 탭 바가 맡는다.
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ChatRoomHeader partner={partner} onBack={onBack} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {renderBody()}
        {sendError !== null && (
          <Typography
            variant="caption"
            color="textDanger"
            accessibilityRole="alert"
            style={styles.sendError}
          >
            {sendError}
          </Typography>
        )}
        <ChatInputBar
          onSend={handleSend}
          editing={editing}
          onCancelEdit={() => {
            setSendError(null);
            actions.cancelEdit();
          }}
          disabled={!canSend}
        />
      </KeyboardAvoidingView>
      <ActionSheet
        visible={actions.isMenuOpen}
        options={actions.menuOptions}
        onClose={actions.closeMenu}
        accessibilityLabel="메시지 메뉴"
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  // 말풍선 사이 간격은 묶음(같은 사람의 연속 메시지)에 따라 말풍선이 정한다.
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  dateDivider: { marginTop: spacing.lg },
  grow: { flexGrow: 1, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
  sendError: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
}));
