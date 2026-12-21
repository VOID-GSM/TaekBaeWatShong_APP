import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useUnreadNotificationCount } from '@/entities/notification';
import { adminRoleLabel } from '@/entities/user';
import { useAdminAuthStore } from '@/features/auth';
import { bellXml } from '@/shared/assets/bell';
import { settingsXml } from '@/shared/assets/settings';
import { borderWidth, IconButton, makeStyles, Typography, useTheme } from '@/shared/ui';

/** 홈 상단 — 이름·역할, 알림, 설정. */
export function HomeHeader() {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const router = useRouter();
  const user = useAdminAuthStore((state) => state.user);
  // 401 로 인한 자동 로그아웃은 어느 화면에서나 일어난다. 저장값 삭제에 실패한 문구를 첫 화면에서 바로 알린다.
  const authError = useAdminAuthStore((state) => state.error);
  const hasUnreadNotifications = useUnreadNotificationCount() > 0;

  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Typography
            variant="titlePage"
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.name}
          >
            {user?.name ?? '관리자'}
          </Typography>
          <Typography variant="bodyMStrong" color="textSecondary">
            {adminRoleLabel(user)}
          </Typography>
        </View>
        {authError !== null && (
          <Typography variant="caption" color="textDanger" accessibilityRole="alert">
            {authError}
          </Typography>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasUnreadNotifications ? '알림, 안 읽은 알림 있음' : '알림'}
        onPress={() => router.push('/notifications')}
        hitSlop={4}
        style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
      >
        <SvgXml xml={bellXml} width={size.iconL} height={size.iconL} color={colors.iconStrong} />
        {hasUnreadNotifications && <View testID="bell-dot" style={styles.bellDot} />}
      </Pressable>
      {/* 로그아웃·관리자 초대는 설정 화면에 있다. */}
      <IconButton
        icon={settingsXml}
        accessibilityLabel="설정"
        onPress={() => router.push('/settings')}
      />
    </View>
  );
}

// 점 지름 7 + 양쪽 흰 테두리
const BELL_DOT_SIZE = 7 + borderWidth.thick * 2;
// 사용자 앱 spacing.xsPlus 와 같은 값 (시안에 없는 요소)
const BELL_DOT_INSET = 6;

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  bell: {
    width: size.iconButton,
    height: size.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  // 사용자 앱 알림 버튼의 점과 같은 모양·위치.
  bellDot: {
    position: 'absolute',
    top: BELL_DOT_INSET,
    right: BELL_DOT_INSET,
    width: BELL_DOT_SIZE,
    height: BELL_DOT_SIZE,
    borderRadius: radius.full,
    borderWidth: borderWidth.thick,
    borderColor: colors.bgApp,
    backgroundColor: colors.textDanger,
  },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
}));
