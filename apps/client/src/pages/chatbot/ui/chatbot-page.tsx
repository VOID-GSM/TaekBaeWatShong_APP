import { CHATBOT_QUESTION_MAX_LENGTH } from '@taekbae/types';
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
  type ChatBubbleMessage,
  type ChatBubbleSender,
  ChatDateDivider,
  groupMessagesByDate,
  toChatBubbleItems,
} from '@/entities/chat';
import {
  CHATBOT_GREETING,
  CHATBOT_NAME,
  CHATBOT_PRIVACY_NOTICE,
  findHandoffDefaults,
  findLatestHandoffSuggestion,
} from '@/entities/chatbot';
import { ChatbotConsentForm, useChatbotConsent } from '@/features/agree-terms';
import { useAskChatbot } from '@/features/ask-chatbot';
import { HandoffSheet, useHandoffChatbot } from '@/features/handoff-chatbot';
import { ChatInputBar } from '@/features/send-chat-message';
import { useStickToBottom } from '@/shared/hooks';
import { ActionSheet, Button, makeStyles, Typography, useTheme } from '@/shared/ui';

import { useChatbot } from '../model/use-chatbot';
import { ChatbotHeader } from './chatbot-header';

export interface ChatbotPageProps {
  onBack: () => void;
  /** 담당자와 연결된 1:1 채팅방을 연다. */
  onOpenRoom: (roomId: number) => void;
}

interface DateSection {
  date: string;
  data: ChatBubbleItem[];
}

const SENDER: ChatBubbleSender = { name: CHATBOT_NAME, isStaff: true };
const WAITING_MESSAGE = '답변을 준비하고 있어요…';

/** 말풍선 하나만 있는 묶음(인사·답변 대기 같은 저장되지 않는 말풍선) */
function singleBubble(message: ChatBubbleMessage): ChatBubbleItem {
  return { message, isFirstInGroup: true, isLastInGroup: true, showTime: false };
}

/**
 * 학생의 챗봇 상담 화면. 택배·분실 문의를 챗봇에게 먼저 묻고, 해결이 안 되면 담당자(학생부·학생회·VOID)와의
 * 1:1 채팅방으로 연결한다(SERVER#75). 선택 동의 전에는 질문만 막는다 — 담당자 연결은 외부 AI 로 보내지 않아 동의 없이도 된다. 시안 없음 — 채팅방(C11)과 같은 말풍선·입력창을 쓴다.
 */
export function ChatbotPage({ onBack, onOpenRoom }: ChatbotPageProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const listRef = useRef<SectionList<ChatBubbleItem, DateSection>>(null);
  const {
    session,
    messages,
    isPending,
    error,
    refetch,
    ensureSession,
    startNewSession,
    isStartingNew,
  } = useChatbot();
  const {
    ask,
    pendingQuestion,
    error: askError,
    clearError: clearAskError,
  } = useAskChatbot({ ensureSession });
  const handoff = useHandoffChatbot({ ensureSession, onConnected: onOpenRoom });
  const consent = useChatbotConsent();
  const [isMenuOpen, setMenuOpen] = useState(false);
  // 새 상담을 시작하면 바꿔, 쓰다 만 질문까지 비운 입력창으로 다시 그린다.
  const [inputKey, setInputKey] = useState(0);
  const [menuError, setMenuError] = useState<string | null>(null);

  const listSections = useMemo<DateSection[]>(
    () =>
      groupMessagesByDate(
        messages.map(({ id, content, isMine, createdAt }) => ({
          id,
          content,
          isMine,
          // 챗봇 대화에는 읽음 표시가 없다.
          isRead: true,
          createdAt,
        })),
      ).map((section) => ({ date: section.date, data: toChatBubbleItems(section.messages) })),
    [messages],
  );
  const suggestion = useMemo(() => findLatestHandoffSuggestion(messages), [messages]);
  const greeting = useMemo(
    () =>
      singleBubble({
        id: -1,
        content: CHATBOT_GREETING,
        isMine: false,
        isRead: true,
        createdAt: new Date(),
      }),
    [],
  );

  const renderItem = useCallback<SectionListRenderItem<ChatBubbleItem, DateSection>>(
    ({ item }) => <ChatBubble item={item} sender={SENDER} />,
    [],
  );

  const scrollToEnd = () => {
    listRef.current?.getScrollResponder()?.scrollToEnd({ animated: true });
  };
  const stickToBottom = useStickToBottom(scrollToEnd);

  const handleSend = useCallback(
    async (content: string) => {
      // 본인이 보낸 질문과 답변은 이전 대화를 보던 중이어도 맨 아래로 내려 보여 준다.
      stickToBottom.scrollOnNextChange();
      await ask(content);
      stickToBottom.scrollOnNextChange();
    },
    [ask, stickToBottom],
  );

  const openHandoff = () => handoff.open(findHandoffDefaults(messages));
  const handleNewSession = async () => {
    setMenuError(null);
    try {
      await startNewSession();
      clearAskError();
      setInputKey((key) => key + 1);
    } catch (cause) {
      setMenuError(cause instanceof Error ? cause.message : '새 상담을 시작하지 못했어요.');
    }
  };

  const handleWithdrawConsent = async () => {
    setMenuError(null);
    try {
      await consent.withdraw();
    } catch {
      setMenuError('동의를 철회하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  const hasConsent = consent.status === 'agreed';
  const isAnswering = pendingQuestion !== null;
  // 질문 처리 중에 연결하면 대화가 엇갈리므로, 답변을 받은 뒤에 연결한다.
  // 상담이 없으면(null) 연결할 때 새로 만들고, 이미 연결됐거나 닫힌 상담이면 막는다.
  const canHandoff =
    !isPending &&
    error === null &&
    !isAnswering &&
    !isStartingNew &&
    session?.handoffAvailable !== false;

  const footer = (
    <View>
      {pendingQuestion !== null && (
        <>
          <ChatBubble
            item={singleBubble({
              id: -2,
              content: pendingQuestion,
              isMine: true,
              isRead: true,
              createdAt: new Date(),
            })}
          />
          <View accessibilityLiveRegion="polite">
            <ChatBubble
              item={singleBubble({
                id: -3,
                content: WAITING_MESSAGE,
                isMine: false,
                isRead: true,
                createdAt: new Date(),
              })}
              sender={SENDER}
            />
          </View>
        </>
      )}
      {!isAnswering && suggestion !== undefined && session?.handoffAvailable !== false && (
        <View style={styles.suggestion}>
          <Typography variant="bodyMStrong">담당자와 이야기해 볼까요?</Typography>
          <Typography color="textSecondary">
            상담 요약을 확인하고 고친 뒤 담당자에게 연결할 수 있어요.
          </Typography>
          <Button
            label="담당자 연결하기"
            variant="brand"
            size="m"
            disabled={!canHandoff}
            onPress={() => handoff.open(suggestion)}
          />
        </View>
      )}
    </View>
  );

  const renderBody = () => {
    if (consent.status === 'required') return <ChatbotConsentForm onAgree={consent.agree} />;
    if (isPending || consent.status === 'loading') {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textBrand} accessibilityLabel="상담 불러오는 중" />
        </View>
      );
    }
    if (error) {
      return (
        <View style={[styles.center, styles.message]}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            상담을 불러오지 못했어요.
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
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <View style={styles.notice}>
              <Typography variant="caption" color="textSecondary">
                {CHATBOT_PRIVACY_NOTICE}
              </Typography>
            </View>
            <ChatBubble item={greeting} sender={SENDER} />
          </View>
        }
        ListFooterComponent={footer}
        onContentSizeChange={stickToBottom.onContentSizeChange}
        // 키보드가 열려 목록이 줄어도 보던 마지막 메시지가 입력창 뒤로 숨지 않게 한다.
        onLayout={stickToBottom.onLayout}
        onScrollEndDrag={stickToBottom.onScrollEnd}
        onMomentumScrollEnd={stickToBottom.onScrollEnd}
      />
    );
  };

  const statusError = askError ?? menuError;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ChatbotHeader
        onBack={onBack}
        onHandoff={openHandoff}
        handoffDisabled={!canHandoff}
        // 답변을 기다리는 중에 새 상담을 시작하면 늦은 답변과 엇갈리므로 메뉴를 숨긴다.
        onOpenMenu={hasConsent && !isAnswering ? () => setMenuOpen(true) : undefined}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        // Android 도 edge-to-edge 가 강제라 adjustResize 로 창이 줄지 않는다 — 두 플랫폼 모두 padding.
        behavior="padding"
      >
        {renderBody()}
        {statusError !== null && (
          <Typography
            variant="caption"
            color="textDanger"
            accessibilityRole="alert"
            style={styles.statusError}
          >
            {statusError}
          </Typography>
        )}
        {hasConsent && (
          <View style={[styles.inputArea, { paddingBottom: insets.bottom }]}>
            <ChatInputBar
              key={inputKey}
              onSend={handleSend}
              disabled={isPending || error !== null || isStartingNew}
              maxLength={CHATBOT_QUESTION_MAX_LENGTH}
              placeholder="챗봇에게 질문하기…"
            />
          </View>
        )}
      </KeyboardAvoidingView>
      <ActionSheet
        visible={isMenuOpen}
        options={[
          ...(session !== null
            ? [{ label: '새 상담 시작', onPress: () => void handleNewSession() }]
            : []),
          { label: '챗봇 동의 철회', onPress: () => void handleWithdrawConsent() },
        ]}
        onClose={() => setMenuOpen(false)}
      />
      <HandoffSheet
        visible={handoff.isOpen}
        target={handoff.target}
        onChangeTarget={handoff.setTarget}
        staffName={handoff.staffName}
        council={handoff.council}
        canSubmit={handoff.canSubmit}
        summary={handoff.summary}
        onChangeSummary={handoff.setSummary}
        onSubmit={() => void handoff.submit()}
        onClose={handoff.close}
        isSubmitting={handoff.isSubmitting}
        error={handoff.error}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  inputArea: { backgroundColor: colors.bgApp },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  notice: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgSubtle,
  },
  dateDivider: { marginTop: spacing.lg },
  suggestion: {
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.bgBrandSofter,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
  statusError: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
}));
