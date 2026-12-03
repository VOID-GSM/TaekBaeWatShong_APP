import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  type StyleProp,
  TextInput,
  type TextInputInstance,
  View,
  type ViewStyle,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

import { sendXml } from '@/shared/assets/send';
import { BrandSurface, makeStyles, Typography, useTheme } from '@/shared/ui';

/** 서버 검증(`sendChatMessageRequestSchema`)과 같은 최대 길이. */
export const CHAT_MESSAGE_MAX_LENGTH = 1000;

/** 고치고 있는 내 메시지 */
export interface ChatInputEditing {
  id: number;
  content: string;
}

export interface ChatInputBarProps {
  /**
   * 앞뒤 공백을 뗀 메시지. 빈 문자열이면 호출되지 않는다.
   * Promise 를 돌려주면 끝날 때까지 전송만 막는다(입력창은 잠그지 않아 키보드가 닫히지 않는다).
   * 성공하면 입력을 비우되, 전송 중에 이어 쓴 글이 있으면 남긴다. 실패하면 입력을 그대로 둔다.
   */
  onSend: (content: string) => Promise<void> | void;
  /**
   * 고치고 있는 메시지. 있으면 입력창을 그 내용으로 채우고 위에 "메시지 수정 중"과 취소를 보인다.
   * 수정이 끝나거나 취소해 `null` 이 되면 수정 전에 쓰던 글을 되돌려 놓는다.
   */
  editing?: ChatInputEditing | null;
  onCancelEdit?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** 채팅 입력창 + 전송 버튼 (Figma `Input bar`). */
export function ChatInputBar({
  onSend,
  editing = null,
  onCancelEdit,
  disabled = false,
  style,
}: ChatInputBarProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // 수정할 메시지가 바뀌면 렌더 중에 입력을 맞춘다(effect 로 하면 이전 글이 한 프레임 보인다).
  // 수정에 들어갈 때 쓰던 글은 draft 에 두었다가 수정이 끝나면 되돌린다.
  const editingId = editing?.id ?? null;
  const [shownEditingId, setShownEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  if (editingId !== shownEditingId) {
    setShownEditingId(editingId);
    if (editing) {
      if (shownEditingId === null) setDraft(text);
      setText(editing.content);
    } else {
      setText(draft);
    }
  }

  // 수정에 들어가면 바로 타이핑할 수 있게 입력창에 포커스를 준다.
  // 액션 시트가 닫히는 중에 부르면 iOS 에서 키보드가 안 올라올 수 있어 한 프레임 늦춘다.
  const inputRef = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (editingId === null) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [editingId]);

  const trimmed = text.trim();
  const canSend = !disabled && !isSending && trimmed.length > 0;

  const handleSend = async () => {
    if (!canSend) return;
    const sentText = text;
    setIsSending(true);
    try {
      await onSend(trimmed);
      setText((current) => (current === sentText ? '' : current));
    } catch {
      // 실패 문구는 화면이 보여 준다. 다시 보낼 수 있게 입력은 남긴다.
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View style={[styles.container, style]}>
      {editing && (
        <View style={styles.editing}>
          <Typography variant="caption" color="textBrand" style={styles.flex}>
            메시지 수정 중
          </Typography>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="메시지 수정 취소"
            hitSlop={8}
            onPress={onCancelEdit}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Typography variant="caption" color="textSecondary">
              취소
            </Typography>
          </Pressable>
        </View>
      )}
      <View style={styles.row}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={editing ? '수정할 메시지 입력' : '메시지 입력'}
          placeholder="메시지 입력…"
          placeholderTextColor={colors.textTertiary}
          value={text}
          onChangeText={setText}
          editable={!disabled}
          maxLength={CHAT_MESSAGE_MAX_LENGTH}
          multiline
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={() => void handleSend()}
          style={styles.field}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={editing ? '메시지 수정 완료' : '메시지 보내기'}
          accessibilityState={{ disabled: !canSend, busy: isSending }}
          disabled={!canSend}
          onPress={() => void handleSend()}
          // 시안은 빈 입력에서도 전송 버튼을 흐리게 하지 않아 모양은 그대로 두고 동작만 막는다.
          style={({ pressed }) => pressed && styles.pressed}
        >
          <BrandSurface style={styles.send}>
            <SvgXml
              xml={sendXml}
              width={size.iconSend}
              height={size.iconSend}
              color={colors.textOnBrand}
            />
          </BrandSurface>
        </Pressable>
      </View>
    </View>
  );
}

/** 입력칸이 여러 줄로 늘어날 때 멈추는 줄 수 */
const MAX_LINES = 4;

const useStyles = makeStyles(
  ({ borderWidth, colors, opacity, radius, size, spacing, typography }) => {
    const text = typography.bodyM;
    // 한 줄일 때 글자가 입력칸 높이 가운데에 오도록 위아래 여백을 정한다.
    const paddingVertical = (size.chatInput - text.lineHeight) / 2;

    return {
      container: {
        gap: spacing.sm,
        padding: spacing.md,
        // 대화 목록과 입력 영역을 구분한다.
        borderTopWidth: borderWidth.thin,
        borderTopColor: colors.borderDefault,
        backgroundColor: colors.bgSurface,
      },
      row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
      editing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.xs,
      },
      flex: { flex: 1 },
      field: {
        flex: 1,
        minHeight: size.chatInput,
        maxHeight: text.lineHeight * MAX_LINES + paddingVertical * 2,
        paddingHorizontal: spacing.lg,
        paddingVertical,
        textAlignVertical: 'center',
        borderRadius: size.chatInput / 2,
        backgroundColor: colors.bgNeutralSoft,
        color: colors.textPrimary,
        ...text,
      },
      send: {
        width: size.chatInput,
        height: size.chatInput,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
      },
      pressed: { opacity: opacity.pressed },
    };
  },
);
