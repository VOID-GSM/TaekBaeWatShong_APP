import { Modal, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles } from '../theme';
import { Typography } from '../typography';

export interface ActionSheetOption {
  label: string;
  onPress: () => void;
  /** 삭제처럼 되돌릴 수 없는 동작은 빨간 글자로 보여 준다. */
  destructive?: boolean;
}

export interface ActionSheetProps {
  visible: boolean;
  options: readonly ActionSheetOption[];
  onClose: () => void;
  /** 스크린 리더용 메뉴 이름. 예: '메시지 메뉴' */
  accessibilityLabel: string;
}

/**
 * 화면 아래에서 올라오는 동작 메뉴. 항목을 누르면 메뉴를 닫은 뒤 그 동작을 부른다.
 * 바깥(어두운 배경)이나 취소를 누르면 아무 동작 없이 닫힌다.
 */
export function ActionSheet({ visible, options, onClose, accessibilityLabel }: ActionSheetProps) {
  const styles = useStyles();

  const select = (option: ActionSheetOption) => {
    onClose();
    option.onPress();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      {/* 배경은 메뉴의 형제로 둔다. 메뉴를 감싸면 iOS VoiceOver 가 하나로 묶어 항목에 못 간다. */}
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="메뉴 닫기"
      />
      {/* 아래 여백은 기기 SafeArea 와 기본 여백 중 큰 값을 쓴다. */}
      <SafeAreaView
        edges={{ bottom: 'maximum' }}
        accessibilityRole="menu"
        accessibilityLabel={accessibilityLabel}
        style={styles.sheet}
      >
        {options.map((option) => (
          <Pressable
            key={option.label}
            accessibilityRole="menuitem"
            onPress={() => select(option)}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
          >
            <Typography
              variant="bodyMStrong"
              color={option.destructive ? 'textDanger' : 'textPrimary'}
              align="center"
            >
              {option.label}
            </Typography>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.item, styles.cancel, pressed && styles.itemPressed]}
        >
          <Typography variant="bodyMStrong" color="textSecondary" align="center">
            취소
          </Typography>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  scrim: { backgroundColor: colors.bgScrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.bgSurface,
  },
  item: {
    minHeight: size.touchTarget,
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  itemPressed: { backgroundColor: colors.bgSubtle },
  cancel: { backgroundColor: colors.bgNeutralSoft },
}));
