import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useUnreadNotificationCount } from '@/entities/notification';
import { useAdminAuthStore } from '@/features/auth';
import { bellXml } from '@/shared/assets/bell';
import { chevronRightXml } from '@/shared/assets/chevron-right';
import { settingsXml } from '@/shared/assets/settings';
import { borderWidth, IconButton, makeStyles, Typography, useTheme } from '@/shared/ui';

export interface HomeHeaderProps {
  /** "약도, 방치자 보기" 링크. 구역 조회는 학생생활안전부 관리자만 할 수 있어 택배기사 홈에서는 끈다. */
  showZoneLink?: boolean;
}

/** 홈 상단 — 인사, (구역 링크), 설정, 알림. */
export function HomeHeader({ showZoneLink = false }: HomeHeaderProps) {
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
        <Typography variant="bodyL" color="textSecondary">
          안녕하세요 👋
        </Typography>
        <Typography variant="titlePage" accessibilityRole="header" numberOfLines={1}>
          {user ? `${user.name}님` : '관리자님'}
        </Typography>
        {authError !== null && (
          <Typography variant="caption" color="textDanger" accessibilityRole="alert">
            {authError}
          </Typography>
        )}
      </View>
      {showZoneLink && (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/zone')}
          hitSlop={{ left: 8, right: 8 }}
          style={({ pressed }) => [styles.zoneLink, pressed && styles.pressed]}
        >
          <Typography variant="caption" color="textTertiary">
            약도, 방치자 보기
          </Typography>
          <SvgXml
            xml={chevronRightXml}
            width={size.iconXs}
            height={size.iconXs}
            color={colors.textTertiary}
          />
        </Pressable>
      )}
      {/* 로그아웃·관리자 초대는 설정 화면에 있다. */}
      <IconButton
        icon={settingsXml}
        accessibilityLabel="설정"
        onPress={() => router.push('/settings')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hasUnreadNotifications ? '알림, 안 읽은 알림 있음' : '알림'}
        onPress={() => router.push('/notifications')}
        hitSlop={4}
        style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
      >
        <SvgXml
          xml={bellXml}
          width={size.iconHeading}
          height={size.iconHeading}
          color={colors.iconStrong}
        />
        {hasUnreadNotifications && <View testID="bell-dot" style={styles.bellDot} />}
      </Pressable>
    </View>
  );
}

// 점 지름 7 + 양쪽 흰 테두리
const BELL_DOT_SIZE = 7 + borderWidth.thick * 2;
// 사용자 앱 spacing.xsPlus 와 같은 값 (시안에 없는 요소)
const BELL_DOT_INSET = 6;

const useStyles = makeStyles(({ colors, opacity, radius, shadow, size, spacing }) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  zoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2xs'],
    minHeight: size.touchTarget,
  },
  bell: {
    width: size.iconButton,
    height: size.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    ...shadow.card,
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
    borderColor: colors.bgSurface,
    backgroundColor: colors.textDanger,
  },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
}));
