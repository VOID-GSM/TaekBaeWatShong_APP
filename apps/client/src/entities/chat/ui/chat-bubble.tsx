import { Pressable, View } from 'react-native';

import { BrandSurface, makeStyles, Typography } from '@/shared/ui';

import { formatChatTime } from '../lib/format';
import type { ChatBubbleItem } from '../model/chat-message';
import { ChatAvatar } from './chat-avatar';

export interface ChatBubbleSender {
  name: string;
  /** 학생생활안전부면 아바타를 `관리` 로 보여 준다. */
  isStaff?: boolean;
}

export interface ChatBubbleProps {
  item: ChatBubbleItem;
  /** 상대 메시지 묶음의 첫 말풍선 옆에 보일 이름·아바타. */
  sender?: ChatBubbleSender;
  /** 상대 메시지를 길게 눌렀을 때(예: 신고). 내 메시지에는 쓰지 않는다. */
  onLongPress?: () => void;
}

// Figma 말풍선 채움 각도 (시안 164.03~166.46, 말풍선 비율마다 조금씩 다르다)
const BUBBLE_GRADIENT_ANGLE = 166.46;

/**
 * 내 메시지는 오른쪽 브랜드 그라디언트, 상대 메시지는 왼쪽 흰 말풍선.
 * 같은 사람의 연속 메시지는 간격을 좁히고, 보낸 사람 쪽 모서리를 이어 붙여 한 묶음처럼 보인다.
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
        <BrandSurface
          angle={BUBBLE_GRADIENT_ANGLE}
          style={[styles.bubble, styles.bubbleMine, !isFirstInGroup && styles.bubbleMineContinued]}
        >
          <Typography variant="bodyMStrong" color="textOnBrand">
            {message.content}
          </Typography>
        </BrandSurface>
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
            style={[
              styles.bubble,
              styles.bubbleOther,
              !isFirstInGroup && styles.bubbleOtherContinued,
            ]}
          >
            <Typography variant="bodyMStrong">{message.content}</Typography>
          </View>
          {meta}
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, size, spacing }) => ({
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  // 보낸 사람 쪽 아래 모서리(꼬리)는 작게 깎고, 묶음의 두 번째부터는 위 모서리도 깎아 앞 말풍선과 잇는다.
  bubbleMine: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.xs },
  bubbleMineContinued: { borderTopRightRadius: radius.xs },
  bubbleOther: {
    borderBottomLeftRadius: radius.xs,
    borderBottomRightRadius: radius.lg,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
  bubbleOtherContinued: { borderTopLeftRadius: radius.xs },
}));
