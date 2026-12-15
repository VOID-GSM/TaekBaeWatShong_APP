import { Pressable, View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import { formatChatTime } from '../lib/format';
import type { ChatBubbleItem } from '../model/chat-message';
import { ChatAvatar } from './chat-avatar';

export interface ChatBubbleSender {
  name: string;
  /** 학생생활안전부면 아바타를 마스코트로 보여 준다. */
  isStaff?: boolean;
}

export interface ChatBubbleProps {
  item: ChatBubbleItem;
  /** 상대 메시지 묶음의 첫 말풍선 옆에 보일 이름·아바타. */
  sender?: ChatBubbleSender;
  /** 상대 메시지를 길게 눌렀을 때(예: 신고). 내 메시지에는 쓰지 않는다. */
  onLongPress?: () => void;
}

/**
 * 내 메시지는 오른쪽 주황색, 상대 메시지는 왼쪽 회색 말풍선.
 * 같은 사람의 연속 메시지는 간격을 좁혀 한 묶음처럼 보인다.
 */
export function ChatBubble({ item, sender, onLongPress }: ChatBubbleProps) {
  const styles = useStyles();
  const { message, isFirstInGroup, showTime } = item;
  const time = formatChatTime(message.createdAt);
  const showUnread = message.isMine && !message.isRead;
  const a11yLabel = [
    message.isMine ? '내 메시지' : sender?.name,
    message.content,
    time,
    showUnread ? '안 읽음' : null,
  ]
    .filter(Boolean)
    .join(', ');

  const meta = (showTime || showUnread) && (
    <View style={[styles.meta, message.isMine && styles.metaMine]}>
      {showUnread && (
        <Typography variant="caption" color="textBrand">
          1
        </Typography>
      )}
      {showTime && (
        <Typography variant="caption" color="textTertiary">
          {time}
        </Typography>
      )}
    </View>
  );

  if (message.isMine) {
    return (
      <View
        accessible
        accessibilityLabel={a11yLabel}
        style={[styles.row, styles.rowMine, !isFirstInGroup && styles.rowContinued]}
      >
        {meta}
        <View style={[styles.bubble, styles.bubbleMine, isFirstInGroup && styles.bubbleMineFirst]}>
          <Typography variant="bodyL" color="textOnBrand">
            {message.content}
          </Typography>
        </View>
      </View>
    );
  }

  const showSender = isFirstInGroup && sender !== undefined;
  return (
    // 길게 누르기는 스크린 리더에서 '동작'(longpress)으로도 부를 수 있게 한다.
    <Pressable
      accessible
      accessibilityLabel={a11yLabel}
      accessibilityHint={onLongPress ? '길게 눌러 신고할 수 있어요' : undefined}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: '신고' }] : undefined}
      onAccessibilityAction={onLongPress}
      onLongPress={onLongPress}
      style={[styles.row, !isFirstInGroup && styles.rowContinued]}
    >
      {/* 묶음의 첫 말풍선에만 아바타를 그리고, 나머지는 같은 폭을 비워 말풍선 왼쪽 끝을 맞춘다. */}
      {sender !== undefined && (
        <View style={styles.avatarSlot}>
          {showSender && <ChatAvatar name={sender.name} isStaff={sender.isStaff} size="xs" />}
        </View>
      )}
      <View style={styles.otherColumn}>
        {showSender && (
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {sender.name}
          </Typography>
        )}
        <View style={styles.otherLine}>
          <View
            style={[styles.bubble, styles.bubbleOther, isFirstInGroup && styles.bubbleOtherFirst]}
          >
            <Typography variant="bodyL">{message.content}</Typography>
          </View>
          {meta}
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.lg },
  rowMine: { justifyContent: 'flex-end', alignItems: 'flex-end', gap: spacing.xs },
  // 같은 사람의 연속 메시지는 간격을 좁힌다.
  rowContinued: { marginTop: spacing.xs },
  avatarSlot: { width: size.avatarBubble },
  otherColumn: { flexShrink: 1, gap: spacing.xs },
  otherLine: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  meta: { flexShrink: 0, alignItems: 'flex-start' },
  metaMine: { alignItems: 'flex-end' },
  bubble: {
    flexShrink: 1,
    maxWidth: size.bubbleMaxWidth,
    paddingHorizontal: spacing.mdPlus,
    paddingVertical: spacing.smPlus,
    borderRadius: radius.lg,
  },
  // 묶음의 첫 말풍선만 보낸 사람 쪽 위 모서리를 작게 깎아 꼬리처럼 보이게 한다.
  bubbleMine: { backgroundColor: colors.bgBubbleMine },
  bubbleMineFirst: { borderTopRightRadius: radius.xs },
  bubbleOther: { backgroundColor: colors.bgNeutralSoft },
  bubbleOtherFirst: { borderTopLeftRadius: radius.xs },
}));
