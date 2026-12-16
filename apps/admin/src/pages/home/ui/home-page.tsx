import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import {
  type ListedParcel,
  ParcelOverviewCard,
  ParcelRow,
  type StoredParcel,
  useAdminParcelOverview,
  useListedParcels,
} from '@/entities/parcel';
import { useAssignedZones, useZoneAssignment } from '@/features/assign-parcel-zone';
import { useIsStaffAdmin } from '@/features/auth';
import { chevronRightXml } from '@/shared/assets/chevron-right';
import { mapXml } from '@/shared/assets/map';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Badge,
  EmptyState,
  GlassScreen,
  makeStyles,
  SectionStatus,
  SegmentedControl,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';
import { ArrivedParcelRow } from '@/widgets/arrived-parcel-row';

import { DriverHome } from './driver-home';
import { HomeHeader } from './home-header';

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

/**
 * 관리자 홈. 택배기사 계정은 택배 현황을 볼 수 없어(서버 403) 안내만 보여 준다.
 * 계정 유형은 로그인 중에 바뀌지 않지만, 훅 순서가 섞이지 않게 화면을 컴포넌트로 나눈다.
 */
export function HomePage() {
  const isStaff = useIsStaffAdmin();
  return isStaff ? <StaffHome /> : <DriverHome />;
}

/** 학생생활안전부 관리자 홈 (시안 A3 도착 · A4 미도착 · A5 가져감). */
function StaffHome() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
  const router = useRouter();
  const [tab, setTab] = useState<HomeTab>('arrived');

  const overviewQuery = useAdminParcelOverview();
  const pendingQuery = useListedParcels('PENDING');
  const claimedQuery = useListedParcels('CLAIMED', tab === 'claimed');
  const overview = overviewQuery.overview;

  const { zoneOf, markAssigned } = useAssignedZones(overviewQuery.dataUpdatedAt);
  const assignment = useZoneAssignment(markAssigned);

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
    <GlassScreen style={styles.screen} glass={glass} header={<HomeHeader />}>
      <FlatList
        testID="admin-home-list"
        data={rows ?? []}
        keyExtractor={(row) => `${row.kind}-${row.parcel.id}`}
        renderItem={renderRow}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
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
            <ParcelOverviewCard
              stored={overview?.storedCount}
              pending={pendingQuery.parcels?.length}
              overdue={overview?.overdueCount}
              footer={
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="약도, 방치자 보기"
                  onPress={() => router.push('/zone')}
                  hitSlop={12}
                  style={({ pressed }) => [styles.zoneLink, pressed && styles.pressed]}
                >
                  <SvgXml
                    xml={mapXml}
                    width={size.iconXs}
                    height={size.iconXs}
                    color={colors.textSecondary}
                  />
                  <Typography color="textSecondary">약도, 방치자 보기</Typography>
                  <SvgXml
                    xml={chevronRightXml}
                    width={size.iconXs}
                    height={size.iconXs}
                    color={colors.textSecondary}
                  />
                </Pressable>
              }
            />
            {hasOtherError && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                최신 현황을 일부 불러오지 못했어요. 당겨서 다시 시도해 주세요.
              </Typography>
            )}
            <SegmentedControl options={TABS} value={tab} onChange={setTab} />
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
            <EmptyState style={styles.empty} title={EMPTY_MESSAGE[tab]} />
          )
        }
      />
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, opacity, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  listHeader: { gap: spacing.lg },
  zoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xsPlus,
  },
  pressed: { opacity: opacity.pressed },
  claimed: { alignItems: 'flex-end', gap: spacing.xs },
  empty: { paddingTop: spacing['4xl'], paddingBottom: spacing['2xl'] },
  flex: { flex: 1 },
}));
