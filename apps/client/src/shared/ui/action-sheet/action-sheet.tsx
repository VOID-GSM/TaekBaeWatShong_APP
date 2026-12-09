import { useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme';
import { Typography } from '../typography';

export interface ActionSheetOption {
  label: string;
  /** danger: 차단처럼 되돌리기 어려운 동작 (빨간 글자). */
  tone?: 'default' | 'danger';
  onPress: () => void;
}

export interface ActionSheetProps {
  visible: boolean;
  /** 목록 위에 보일 제목. 예: '신고 사유를 골라 주세요' */
  title?: string;
  options: readonly ActionSheetOption[];
  /** 배경·취소·뒤로가기로 닫을 때. 항목을 누르면 먼저 닫은 뒤(시트가 사라진 뒤) 항목의 onPress 를 부른다. */
  onClose: () => void;
}

/**
 * 화면 아래에서 올라오는 선택 목록 + 취소 버튼. 시안 없음 — 디자인 미대조.
 * iOS `ActionSheetIOS` 는 Android 에 없어서 두 플랫폼에 같은 모양으로 직접 그린다.
 */
export function ActionSheet({ visible, title, options, onClose }: ActionSheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  // iOS 는 Modal 이 닫히는 중에 띄운 Alert 가 무시되므로, 고른 동작은 Modal 이 사라진 뒤(onDismiss) 부른다.
  const pendingRef = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pendingRef.current;
    pendingRef.current = null;
    action?.();
  };
  const select = (option: ActionSheetOption) => {
    pendingRef.current = option.onPress;
    onClose();
    // onDismiss 는 iOS 에서만 불린다.
    if (Platform.OS !== 'ios') runPending();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={runPending}
    >
      {/* 배경은 시트의 형제로 둔다. 시트를 감싸면 iOS VoiceOver 가 하나로 묶어 항목에 못 간다. */}
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="닫기"
      />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
        <View accessibilityRole="menu" style={styles.group}>
          {title !== undefined && (
            <Typography
              variant="caption"
              color="textSecondary"
              align="center"
              accessibilityRole="header"
              style={styles.title}
            >
              {title}
            </Typography>
          )}
          {options.map((option, index) => (
            <Pressable
              key={option.label}
              accessibilityRole="menuitem"
              onPress={() => select(option)}
              style={({ pressed }) => [
                styles.item,
                (index > 0 || title !== undefined) && styles.divider,
                pressed && styles.itemPressed,
              ]}
            >
              <Typography
                variant="bodyMStrong"
                align="center"
                color={option.tone === 'danger' ? 'textDanger' : 'textPrimary'}
              >
                {option.label}
              </Typography>
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.group, styles.item, pressed && styles.itemPressed]}
        >
          <Typography variant="bodyMStrong" align="center" color="textSecondary">
            취소
          </Typography>
        </Pressable>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, size, spacing }) => ({
  scrim: { backgroundColor: colors.bgScrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  group: { overflow: 'hidden', borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  title: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  item: {
    minHeight: size.touchTarget,
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  divider: { borderTopWidth: borderWidth.thin, borderTopColor: colors.borderDefault },
  itemPressed: { backgroundColor: colors.bgSubtle },
}));
