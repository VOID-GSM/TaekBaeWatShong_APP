import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { useUnreadNotificationCount } from '@/entities/notification';
import {
  type ListedParcel,
  ParcelRow,
  ParcelStatCard,
  type StoredParcel,
  useAdminParcelOverview,
  useListedParcels,
} from '@/entities/parcel';
import { useAssignedZones, useZoneAssignment } from '@/features/assign-parcel-zone';
import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { bellXml } from '@/shared/assets/bell';
import { chevronRightXml } from '@/shared/assets/chevron-right';
import { infoSmallXml } from '@/shared/assets/info-small';
import { useBottomScrollInset } from '@/shared/hooks';
import { confirmAsync } from '@/shared/lib';
import {
  Badge,
  borderWidth,
  makeStyles,
  SectionStatus,
  SegmentedControl,
  Typography,
  useTheme,
} from '@/shared/ui';
import { ArrivedParcelRow } from '@/widgets/arrived-parcel-row';

type HomeTab = 'arrived' | 'pending' | 'claimed';

const TABS = [
  { value: 'arrived', label: '도착' },
  { value: 'pending', label: '미도착' },
  { value: 'claimed', label: '가져감' },
] as const satisfies readonly { value: HomeTab; label: string }[];

const SUBJECT: Record<HomeTab, string> = {
  arrived: '도착한 택배',
  pending: '도착하지 않은 택배',
  claimed: '가져간 택배',
};

const EMPTY_MESSAGE: Record<HomeTab, string> = {
  arrived: '보관 중인 택배가 없어요.',
  pending: '도착 예정인 택배가 없어요.',
  claimed: '최근 3일 동안 가져간 택배가 없어요.',
};

type HomeRow =
  { kind: 'arrived'; parcel: StoredParcel } | { kind: 'pending' | 'claimed'; parcel: ListedParcel };

/** 관리자 홈 (시안 A3 도착 · A4 미도착 · A5 가져감). */
export function HomePage() {
  const styles = useStyles();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
  const router = useRouter();
  const user = useAdminAuthStore((state) => state.user);
  const authError = useAdminAuthStore((state) => state.error);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [tab, setTab] = useState<HomeTab>('arrived');

  const overviewQuery = useAdminParcelOverview();
  const pendingQuery = useListedParcels('PENDING');
  const claimedQuery = useListedParcels('CLAIMED', tab === 'claimed');
  const overview = overviewQuery.overview;

  const { zoneOf, markAssigned } = useAssignedZones(overviewQuery.dataUpdatedAt);
  const assignment = useZoneAssignment(markAssigned);
  const hasUnreadNotifications = useUnreadNotificationCount() > 0;

  const tabQuery = { arrived: overviewQuery, pending: pendingQuery, claimed: claimedQuery }[tab];
  const rows: HomeRow[] | undefined = {
    arrived: overview?.stored.map((parcel) => ({ kind: 'arrived' as const, parcel })),
    pending: pendingQuery.parcels?.map((parcel) => ({ kind: 'pending' as const, parcel })),
    claimed: claimedQuery.parcels?.map((parcel) => ({ kind: 'claimed' as const, parcel })),
  }[tab];
  // 지금 탭의 첫 조회 실패는 목록 자리에서 알린다. 그 밖의 실패(이전 값 유지, 다른 탭의 숫자)만 한 줄로 알린다.
  const hasOtherError = [overviewQuery, pendingQuery, tabQuery].some(
    (query) => query.error !== null && !(query === tabQuery && rows === undefined),
  );

  // isRefetching 은 백그라운드 재조회(구역 배정 후 무효화)에도 true 가 된다.
  // 사용자가 당겼을 때만 스피너를 보여 주려고 따로 둔다 (분실 신고 목록과 같은 방식).
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const onPullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await Promise.all([
        overviewQuery.refetch(),
        pendingQuery.refetch(),
        tab === 'claimed' ? claimedQuery.refetch() : undefined,
      ]);
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const handleLogout = async () => {
    // 이름 옆 작은 링크라 잘못 누르기 쉽고, 로그아웃하면 OAuth 로그인을 처음부터 다시 해야 해서 한 번 확인한다.
    const confirmed = await confirmAsync({
      title: '로그아웃할까요?',
      confirmLabel: '로그아웃',
      destructive: true,
    });
    if (!confirmed) return;

    setIsLoggingOut(true);
    // 성공하면 가드가 로그인 화면으로 보낸다. 실패 문구는 스토어의 error 로 표시한다.
    await logoutAdmin().catch(() => {});
    setIsLoggingOut(false);
  };

  const renderRow = ({ item }: { item: HomeRow }) => {
    if (item.kind === 'arrived') {
      return (
        <ArrivedParcelRow parcel={item.parcel} zone={zoneOf(item.parcel)} assignment={assignment} />
      );
    }

    const { parcel } = item;
    if (item.kind === 'pending') {
      return (
        <ParcelRow
          invoiceNumber={parcel.invoiceNumber}
          meta={parcel.ownerName ?? '이름 없음'}
          right={<Badge tone="neutral" label="미도착" />}
        />
      );
    }
    return (
      <ParcelRow
        invoiceNumber={parcel.invoiceNumber}
        meta={[parcel.ownerName, parcel.claimedAt && `${parcel.claimedAt} 회수`]
          .filter(Boolean)
          .join(' · ')}
        right={
          <View style={styles.claimed}>
            <Badge tone="neutral" label="가져감" />
            {parcel.deleteIn !== undefined && (
              <Typography variant="micro" color="textTertiary">
                {parcel.deleteIn}
              </Typography>
            )}
          </View>
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Typography variant="bodyL" color="textSecondary">
            안녕하세요 👋
          </Typography>
          <View style={styles.nameRow}>
            <Typography
              variant="titlePage"
              accessibilityRole="header"
              numberOfLines={1}
              style={styles.shrink}
            >
              {user ? `${user.name}님` : '관리자님'}
            </Typography>
            {/* 설정 화면이 없어 이름 옆에 눈에 덜 띄는 링크로 둔다 (client 홈과 같은 방식). */}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isLoggingOut, busy: isLoggingOut }}
              disabled={isLoggingOut}
              onPress={() => void handleLogout()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={({ pressed }) => [pressed && styles.pressed, isLoggingOut && styles.disabled]}
            >
              <Typography variant="caption" color="textTertiary">
                로그아웃
              </Typography>
            </Pressable>
          </View>
          {authError !== null && (
            <Typography variant="caption" color="textDanger" accessibilityRole="alert">
              {authError}
            </Typography>
          )}
        </View>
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

      <FlatList
        testID="admin-home-list"
        data={rows ?? []}
        keyExtractor={(row) => `${row.kind}-${row.parcel.id}`}
        renderItem={renderRow}
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.textBrand}
            colors={[colors.textBrand]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View style={styles.stats}>
              <ParcelStatCard label="도착" value={overview?.storedCount} tone="brand" />
              <ParcelStatCard label="미도착" value={pendingQuery.parcels?.length} />
              <ParcelStatCard label="방치 경고" value={overview?.overdueCount} tone="danger" />
            </View>
            {hasOtherError && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                최신 현황을 일부 불러오지 못했어요. 당겨서 다시 시도해 주세요.
              </Typography>
            )}
            <SegmentedControl options={TABS} value={tab} onChange={setTab} />
            {tab === 'claimed' && (
              <View style={styles.info}>
                <SvgXml
                  xml={infoSmallXml}
                  width={size.iconXs}
                  height={size.iconXs}
                  color={colors.textBrand}
                />
                <Typography variant="caption" color="textBrandStrong" style={styles.flex}>
                  가져간 택배는 3일 동안만 목록에 표시돼요
                </Typography>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          rows === undefined ? (
            <SectionStatus
              subject={SUBJECT[tab]}
              errorMessage={tabQuery.error?.message}
              onRetry={() => void tabQuery.refetch()}
            />
          ) : (
            <Typography color="textTertiary" align="center" style={styles.empty}>
              {EMPTY_MESSAGE[tab]}
            </Typography>
          )
        }
      />
    </SafeAreaView>
  );
}

// 점 지름 7 + 양쪽 흰 테두리
const BELL_DOT_SIZE = 7 + borderWidth.thick * 2;
// 사용자 앱 spacing.xsPlus 와 같은 값 (시안에 없는 요소)
const BELL_DOT_INSET = 6;

const useStyles = makeStyles(({ colors, opacity, radius, shadow, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  content: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  listHeader: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.sm },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgBrandSoft,
  },
  claimed: { alignItems: 'flex-end', gap: spacing.xs },
  empty: { paddingVertical: spacing['2xl'] },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  shrink: { flexShrink: 1 },
  flex: { flex: 1 },
}));
