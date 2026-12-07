import { type StyleProp, View, type ViewStyle } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

export interface ChatInputNoticeProps {
  message: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * 메시지를 보낼 수 없는 방에서 입력창 자리에 대신 보이는 안내(예: 탈퇴한 상대).
 * 시안 없음 — 입력창과 같은 높이·위쪽 구분선으로 자리만 바꾼다. 디자인 미대조.
 */
export function ChatInputNotice({ message, style }: ChatInputNoticeProps) {
  const styles = useStyles();

  return (
    <View style={[styles.container, style]}>
      <Typography color="textSecondary" align="center">
        {message}
      </Typography>
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, size, spacing }) => ({
  container: {
    // 입력창(`ChatInputBar`)과 높이를 맞춰 바뀔 때 대화 목록이 출렁이지 않게 한다.
    minHeight: size.chatInput + spacing.md * 2,
    justifyContent: 'center',
    padding: spacing.md,
    borderTopWidth: borderWidth.thin,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
}));
