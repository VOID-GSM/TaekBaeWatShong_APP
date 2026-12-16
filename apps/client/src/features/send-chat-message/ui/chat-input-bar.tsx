import { useState } from 'react';
import { Pressable, type StyleProp, TextInput, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { sendXml } from '@/shared/assets/send';
import { makeStyles, size, useTheme } from '@/shared/ui';

/** 서버 검증(`sendChatMessageRequestSchema`)과 같은 최대 길이. */
export const CHAT_MESSAGE_MAX_LENGTH = 1000;

export interface ChatInputBarProps {
  /**
   * 앞뒤 공백을 뗀 메시지. 빈 문자열이면 호출되지 않는다.
   * Promise 를 돌려주면 끝날 때까지 전송만 막는다(입력창은 잠그지 않아 키보드가 닫히지 않는다).
   * 보내는 즉시 입력을 비운다. 실패하면 보낸 글을 되돌리고, 그사이 쓴 글이 있으면 그 앞에 붙인다.
   */
  onSend: (content: string) => Promise<void> | void;
  disabled?: boolean;
  /** 기본값은 채팅 메시지 최대 길이. 챗봇 질문처럼 서버 제한이 다르면 넘긴다. */
  maxLength?: number;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}

/** 채팅 입력창 + 전송 버튼 (Figma `Input bar`). */
export function ChatInputBar({
  onSend,
  disabled = false,
  maxLength = CHAT_MESSAGE_MAX_LENGTH,
  placeholder = '메시지 입력…',
  style,
}: ChatInputBarProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const trimmed = text.trim();
  const canSend = !disabled && !isSending && trimmed.length > 0;

  const handleSend = async () => {
    if (!canSend) return;
    const sentText = text;
    setIsSending(true);
    setText('');
    try {
      await onSend(trimmed);
    } catch {
      // 실패 문구는 화면이 보여 준다. 다시 보낼 수 있게 글을 되돌린다.
      // TextInput 의 maxLength 는 타이핑만 막으므로 합친 글은 직접 자른다.
      setText((current) => (current ? `${sentText}\n${current}`.slice(0, maxLength) : sentText));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.capsule}>
        <TextInput
          accessibilityLabel="메시지 입력"
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          value={text}
          onChangeText={setText}
          editable={!disabled}
          maxLength={maxLength}
          multiline
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={() => void handleSend()}
          style={styles.field}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="메시지 보내기"
          accessibilityState={{ disabled: !canSend, busy: isSending }}
          disabled={!canSend}
          onPress={() => void handleSend()}
          // 보낼 글이 없으면 회색으로 바꿔 누를 수 없음을 보여 준다.
          style={({ pressed }) => [
            styles.send,
            canSend ? styles.sendActive : styles.sendIdle,
            pressed && styles.pressed,
          ]}
        >
          <SvgXml
            xml={sendXml}
            width={size.iconSend}
            height={size.iconSend}
            color={canSend ? colors.iconOnBrand : colors.iconMuted}
          />
        </Pressable>
      </View>
    </View>
  );
}

/** 입력칸이 여러 줄로 늘어날 때 멈추는 줄 수 */
const MAX_LINES = 4;
/** 전송 버튼과 캡슐 가장자리 사이 */
const SEND_INSET = (size.chatInput - size.chatSend) / 2;

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing, typography }) => {
  const text = typography.bodyM;
  // 한 줄일 때 글자가 입력칸 높이 가운데에 오도록 위아래 여백을 정한다.
  const paddingVertical = (size.chatInput - text.lineHeight) / 2;

  return {
    container: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
    // 글자가 늘어나면 캡슐이 위로 커지고 전송 버튼은 아래에 남는다.
    capsule: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      paddingRight: SEND_INSET,
      borderRadius: size.chatInput / 2,
      backgroundColor: colors.bgNeutralSoft,
    },
    field: {
      flex: 1,
      minHeight: size.chatInput,
      maxHeight: text.lineHeight * MAX_LINES + paddingVertical * 2,
      paddingLeft: spacing.xl,
      paddingRight: spacing.sm,
      paddingVertical,
      textAlignVertical: 'center',
      color: colors.textPrimary,
      // 웹 브라우저의 기본 초점 외곽선을 끈다.
      outlineStyle: 'solid',
      outlineWidth: 0,
      ...text,
    },
    send: {
      width: size.chatSend,
      height: size.chatSend,
      marginBottom: SEND_INSET,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
    },
    sendActive: { backgroundColor: colors.bgBrand },
    sendIdle: { backgroundColor: colors.bgSurface },
    pressed: { opacity: opacity.pressed },
  };
});
