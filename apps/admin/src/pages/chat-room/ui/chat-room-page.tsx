import { ApiError } from '@taekbae/api';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  type ListRenderItem,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ChatBubble,
  type ChatBubbleItem,
  toChatBubbleItems,
  useActiveChatRoom,
} from '@/entities/chat';
import { formatLostAt, formatReporter, formatWaybill } from '@/entities/lost-report';
import { ChatInputBar, ChatInputNotice } from '@/features/send-chat-message';
import { useScreenFocused, useStickToBottom } from '@/shared/hooks';
import { Button, makeStyles, TopBar, Typography, useTheme } from '@/shared/ui';

import { useChatRoom } from '../model/use-chat-room';
import { ChatRoomHeader } from './chat-room-header';
import { ReportBanner } from './report-banner';

export interface ChatRoomPageProps {
  roomId: number;
  /** 신고 목록에서 채팅을 시작했을 때 그 신고. 배너·부제에 쓴다. */
  reportId?: number;
  onBack: () => void;
}

const WITHDRAWN_PARTNER_NOTICE = '탈퇴한 사용자와는 채팅할 수 없어요';

/** 403(남의 방)·404(없는 방)는 다시 시도해도 소용없어 따로 안내한다. */
const isMissingRoom = (error: Error | null) =>
  error instanceof ApiError && (error.status === 403 || error.status === 404);

/** 관리자 1:1 채팅방 (시안 A9). */
export function ChatRoomPage({ roomId, reportId, onBack }: ChatRoomPageProps) {
  const styles = useStyles();
  // 탭 화면 안이라 아래 inset 은 떠 있는 탭 바 높이다(키보드가 떠 있으면 0).
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const listRef = useRef<FlatList<ChatBubbleItem>>(null);
  const isFocused = useScreenFocused();
  // 보고 있는 방의 새 메시지는 배너로 알리지 않는다.
  useActiveChatRoom(roomId, isFocused);
  const { room, report, messages, isPending, error, send, refetch } = useChatRoom(
    roomId,
    reportId,
    isFocused,
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const items = useMemo(() => toChatBubbleItems(messages), [messages]);
  const partnerName = room?.partner.name;
  const renderItem = useCallback<ListRenderItem<ChatBubbleItem>>(
    ({ item }) => (
      <ChatBubble
        item={item}
        sender={partnerName === undefined ? undefined : { name: partnerName }}
      />
    ),
    [partnerName],
  );
  const stickToBottom = useStickToBottom(() => listRef.current?.scrollToEnd({ animated: true }));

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

  // 방 정보가 없으면 헤더를 그릴 수 없어 기본 제목 바로 로딩·에러를 보여 준다.
  if (room === undefined) {
    const renderState = () => {
      if (isMissingRoom(error)) {
        return (
          <Typography color="textSecondary" align="center">
            채팅방을 찾을 수 없어요.
          </Typography>
        );
      }
      if (error) {
        return (
          <>
            <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
              대화를 불러오지 못했어요.
            </Typography>
            <Typography color="textSecondary" align="center">
              {error.message}
            </Typography>
            <Button variant="brand" label="다시 시도" onPress={refetch} style={styles.retry} />
          </>
        );
      }
      return <ActivityIndicator color={colors.textBrand} accessibilityLabel="대화 불러오는 중" />;
    };

    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <TopBar title="1:1 채팅" onBack={onBack} />
        <View style={[styles.center, styles.message]}>{renderState()}</View>
      </SafeAreaView>
    );
  }

  const isWithdrawn = room.partner.withdrawn;
  // 신고자 표시(`이름 · 학번`, `이름 · 선생님`)와 같은 규칙을 쓴다. 탈퇴한 상대는 서버 이름("탈퇴한 사용자")만.
  const title = isWithdrawn
    ? room.partner.name
    : formatReporter({
        reporterName: room.partner.name,
        studentNumber: room.partner.studentNumber,
        reporterRole: room.partner.role,
      });

  return (
    // 아래 여백은 입력창 영역이 탭 바 높이만큼 둔다.
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ChatRoomHeader
        name={room.partner.name}
        title={title}
        subtitle={report && `${report.alias} · ${formatWaybill(report)}`}
        onBack={onBack}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        // Android 도 edge-to-edge 가 강제라 adjustResize 로 창이 줄지 않는다 — 두 플랫폼 모두 padding.
        behavior="padding"
      >
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(item) => String(item.message.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            report && (
              <ReportBanner
                label={`분실 신고 · 예상 시각 ${formatLostAt(report.lostEstimatedAt)}`}
              />
            )
          }
          ListEmptyComponent={
            isPending ? (
              <ActivityIndicator color={colors.textBrand} accessibilityLabel="대화 불러오는 중" />
            ) : error ? (
              // 방은 받았지만 메시지를 받지 못한 경우
              <View style={styles.message}>
                <Typography color="textSecondary" align="center" accessibilityRole="alert">
                  {`대화를 불러오지 못했어요. ${error.message}`}
                </Typography>
                <Button variant="soft" label="다시 시도" onPress={refetch} />
              </View>
            ) : (
              <Typography color="textTertiary" align="center" style={styles.empty}>
                아직 주고받은 메시지가 없어요
              </Typography>
            )
          }
          // 새 메시지가 붙으면 바닥 근처에 있을 때(또는 본인이 보낸 직후)만 맨 아래로 내린다.
          onContentSizeChange={stickToBottom.onContentSizeChange}
          // 키보드가 열려 목록이 줄어도 보던 마지막 메시지가 입력창 뒤로 숨지 않게 한다.
          onLayout={stickToBottom.onLayout}
          onScrollEndDrag={stickToBottom.onScrollEnd}
          onMomentumScrollEnd={stickToBottom.onScrollEnd}
        />
        {sendError !== null && !isWithdrawn && (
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
          ) : (
            <ChatInputBar onSend={handleSend} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  // 입력창 배경을 떠 있는 탭 바 뒤까지 이어 메시지가 탭 바 사이로 비치지 않게 한다.
  inputArea: { backgroundColor: colors.bgApp },
  // 말풍선 사이 간격은 묶음(같은 사람의 연속 메시지)에 따라 말풍선이 정한다.
  content: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
  empty: { paddingTop: spacing['4xl'] },
  sendError: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
}));
