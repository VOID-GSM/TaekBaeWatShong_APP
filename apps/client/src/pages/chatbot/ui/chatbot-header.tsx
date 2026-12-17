import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ChatAvatar } from '@/entities/chat';
import { CHATBOT_NAME } from '@/entities/chatbot';
import { chevronLeftXml } from '@/shared/assets/chevron-left';
import { Icon, makeStyles, Typography, useTheme } from '@/shared/ui';

export interface ChatbotHeaderProps {
  onBack: () => void;
  /** 담당자 연결 시트를 연다. 상담 중이면 언제든 누를 수 있다. */
  onHandoff: () => void;
  handoffDisabled?: boolean;
  /** 있으면 더보기(새 상담 시작·동의 철회) 버튼을 그린다. */
  onOpenMenu?: () => void;
}

/** 챗봇 상담 헤더. 채팅방 헤더(`ChatRoomHeader`)와 같은 모양에 "담당자 연결" 버튼을 더했다. 시안 없음. */
export function ChatbotHeader({
  onBack,
  onHandoff,
  handoffDisabled = false,
  onOpenMenu,
}: ChatbotHeaderProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="뒤로 가기"
        onPress={onBack}
        style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
      >
        <SvgXml
          xml={chevronLeftXml}
          width={size.iconM}
          height={size.iconM}
          color={colors.iconStrong}
        />
      </Pressable>
      <ChatAvatar name={CHATBOT_NAME} isStaff size="s" />
      <Typography
        variant="sectionTitle"
        numberOfLines={1}
        accessibilityRole="header"
        style={styles.name}
      >
        {CHATBOT_NAME}
      </Typography>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="담당자 연결"
        accessibilityState={{ disabled: handoffDisabled }}
        disabled={handoffDisabled}
        onPress={onHandoff}
        style={({ pressed }) => [
          styles.handoff,
          handoffDisabled && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Typography variant="bodyMStrong" color="textBrand">
          담당자 연결
        </Typography>
      </Pressable>
      {onOpenMenu && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="상담 메뉴"
          onPress={onOpenMenu}
          style={({ pressed }) => [styles.iconButton, styles.menu, pressed && styles.pressed]}
        >
          <Icon name="more" />
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.header,
    paddingVertical: spacing.md,
    paddingLeft: spacing.xs,
    paddingRight: spacing.lg,
    backgroundColor: colors.bgApp,
  },
  iconButton: {
    width: size.touchTarget,
    height: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: { marginLeft: -spacing.md, marginRight: -spacing.md },
  handoff: {
    minHeight: size.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.bgBrandSoft,
  },
  name: { flex: 1 },
  disabled: { opacity: opacity.disabled },
  pressed: { opacity: opacity.pressed },
}));
