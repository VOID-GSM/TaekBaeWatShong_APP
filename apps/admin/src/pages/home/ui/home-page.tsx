import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import {
  type ListedParcel,
  ParcelRow,
  ParcelStatCard,
  type StoredParcel,
  useAdminParcelOverview,
  useListedParcels,
} from '@/entities/parcel';
import { useAssignedZones, useZoneAssignment } from '@/features/assign-parcel-zone';
import { useIsDriverAdmin } from '@/features/auth';
import { infoSmallXml } from '@/shared/assets/info-small';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Badge,
  makeStyles,
  SectionStatus,
  SegmentedControl,
  Typography,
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
  const isDriver = useIsDriverAdmin();
  return isDriver ? <DriverHome /> : <StaffHome />;
}

/** 학생생활안전부 관리자 홈 (시안 A3 도착 · A4 미도착 · A5 가져감). */
function StaffHome() {
  const styles = useStyles();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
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
    <SafeAreaView style={styles.screen} edges={['top']}>
      <HomeHeader showZoneLink />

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

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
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
  flex: { flex: 1 },
}));
