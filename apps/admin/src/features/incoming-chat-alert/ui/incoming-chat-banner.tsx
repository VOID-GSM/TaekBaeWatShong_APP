import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, Typography, useTheme } from '@/shared/ui';

import type { IncomingChat } from '../model/use-incoming-chat-alert';

export interface IncomingChatBannerProps {
  alert: IncomingChat | null;
  /** 배너를 누르면 그 채팅방으로 간다. */
  onOpen: (roomId: number) => void;
  onDismiss: () => void;
}

/** 다른 화면에 있을 때 새 채팅이 오면 화면 위에 잠깐 뜨는 배너. 시안에 없어 채팅 목록 카드 모양을 따랐다. */
export function IncomingChatBanner({ alert, onOpen, onDismiss }: IncomingChatBannerProps) {
  const styles = useStyles();
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  if (!alert) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingTop: insets.top + spacing.sm }]}
    >
      <Pressable
        key={alert.key}
        accessibilityRole="button"
        accessibilityLabel={`새 채팅, ${alert.title}: ${alert.message}`}
        accessibilityHint="누르면 채팅방으로 이동합니다"
        accessibilityLiveRegion="polite"
        onPress={() => {
          onDismiss();
          onOpen(alert.roomId);
        }}
        style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      >
        <View style={styles.accent} />
        <View style={styles.texts}>
          <Typography variant="bodyMStrong" numberOfLines={1}>
            {alert.title}
          </Typography>
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {alert.message}
          </Typography>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="새 채팅 알림 닫기"
          hitSlop={12}
          onPress={onDismiss}
        >
          <Typography variant="caption" color="textTertiary">
            닫기
          </Typography>
        </Pressable>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, shadow, spacing }) => ({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.lg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
  pressed: { opacity: opacity.pressed },
  accent: {
    alignSelf: 'stretch',
    width: 4,
    borderRadius: radius.full,
    backgroundColor: colors.textBrand,
  },
  texts: { flex: 1, gap: spacing['2xs'] },
}));
