/**
 * 관리자 홈 (메인 탭 `/`).
 * 시안 없음 — 디자인 미대조. 기존 토큰·컴포넌트(Card·Button·Badge·Typography)로 구성했고,
 * 배치·문구·상태 표시는 임의로 정했다 — 디자이너 확인 필요.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { useOpenLostReportCount } from '@/entities/lost-report';
import {
  StoredParcelRow,
  useAdminParcelOverview,
  usePendingParcelCount,
  ZoneStockTile,
} from '@/entities/parcel';
import { useUnassignedParcels } from '@/features/assign-parcel-zone';
import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { flagXml } from '@/shared/assets/flag';
import { confirmAsync } from '@/shared/lib';
import { Button, Card, makeStyles, Typography, useTheme } from '@/shared/ui';
import { ParcelOverviewSummary } from '@/widgets/parcel-overview-summary';
import { UnassignedParcelList } from '@/widgets/unassigned-parcel-list';

/** 그리드 한 줄에 놓는 구역 칸 수 (A~C / D~F 선반에 맞춤). */
const ZONE_COLUMNS = 3;

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

interface SectionStatusProps {
  /** 무엇을 불러오는지 — `보관 현황`. 로딩 라벨·에러 문구·다시 시도 라벨에 쓴다. */
  subject: string;
  errorMessage?: string;
  onRetry: () => void;
}

/** 데이터 영역 하나의 첫 로딩·에러 자리. 다른 영역은 각자 따로 보여 준다. */
function SectionStatus({ subject, errorMessage, onRetry }: SectionStatusProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <Card style={styles.status}>
      {errorMessage === undefined ? (
        <ActivityIndicator
          color={colors.textBrand}
          accessibilityLabel={`${subject}을 불러오는 중`}
        />
      ) : (
        <View style={styles.statusMessage}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            {subject}을 불러오지 못했어요.
          </Typography>
          <Typography color="textSecondary" align="center">
            {errorMessage}
          </Typography>
          <Button
            variant="soft"
            size="small"
            label="다시 시도"
            accessibilityLabel={`${subject} 다시 시도`}
            onPress={onRetry}
            hitSlop={2}
            style={styles.retry}
          />
        </View>
      )}
    </Card>
  );
}

interface InlineErrorProps {
  /** 무엇을 불러오는지 — `도착 예정 수`. */
  subject: string;
  onRetry: () => void;
}

/** 값 하나를 처음부터 불러오지 못했을 때의 한 줄 안내와 다시 시도. */
function InlineError({ subject, onRetry }: InlineErrorProps) {
  const styles = useStyles();

  return (
    <View style={styles.inlineError}>
      <Typography
        variant="caption"
        color="textDanger"
        accessibilityRole="alert"
        style={styles.shrink}
      >
        {subject}를 불러오지 못했어요.
      </Typography>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${subject} 다시 시도`}
        onPress={onRetry}
        hitSlop={{ left: 8, right: 8 }}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      >
        <Typography variant="caption" color="textBrand">
          다시 시도
        </Typography>
      </Pressable>
    </View>
  );
}

export function HomePage() {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const router = useRouter();
  const user = useAdminAuthStore((state) => state.user);
  const authError = useAdminAuthStore((state) => state.error);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const overviewQuery = useAdminParcelOverview();
  const pendingQuery = usePendingParcelCount();
  const openReports = useOpenLostReportCount();
  const openReportCount = openReports.count;
  const overview = overviewQuery.overview;
  const unassigned = useUnassignedParcels(overview, overviewQuery.dataUpdatedAt);

  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  // isRefetching 은 백그라운드 재조회(구역 배정 후 무효화, 탭 점 쿼리)에도 true 가 된다.
  // 사용자가 당겼을 때만 스피너를 보여 주려고 따로 둔다 (분실 신고 목록과 같은 방식).
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const onPullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await Promise.all([overviewQuery.refetch(), pendingQuery.refetch(), openReports.refetch()]);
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

  const selectedStock = overview?.zones.find((stock) => stock.zone === selectedZone);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Typography variant="bodyL" color="textSecondary">
          택배왔숑 관리자
        </Typography>
        <View style={styles.nameRow}>
          <Typography variant="titlePage" accessibilityRole="header" style={styles.shrink}>
            {user ? `${user.name}님` : '관리자님'}
          </Typography>
          {/* 설정 화면이 없어 이름 옆에 눈에 덜 띄는 링크로 둔다 (client 홈과 같은 방식). */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isLoggingOut, busy: isLoggingOut }}
            disabled={isLoggingOut}
            onPress={() => void handleLogout()}
            hitSlop={{ left: 8, right: 8 }}
            style={({ pressed }) => [
              styles.link,
              pressed && styles.pressed,
              isLoggingOut && styles.disabled,
            ]}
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

      {/* TODO: 보관 택배가 많아지면 FlatList/SectionList 로 바꾼다 (요약·배너는 ListHeaderComponent 로). */}
      <ScrollView
        testID="admin-home-scroll"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.textBrand}
            colors={[colors.textBrand]}
          />
        }
      >
        <View style={styles.section}>
          <ParcelOverviewSummary
            pendingCount={pendingQuery.count}
            storedCount={overview?.storedCount}
            overdueCount={overview?.overdueCount}
            unassignedCount={unassigned.count}
          />
          {/* 이미 받은 값이 있는데 새로고침이 실패하면 화면은 그대로라 실패한 줄 모른다 — 한 줄로 알린다. */}
          {((overview !== undefined && overviewQuery.error !== null) ||
            (pendingQuery.count !== undefined && pendingQuery.error !== null) ||
            (openReportCount !== undefined && openReports.error !== null)) && (
            <Typography variant="caption" color="textDanger" accessibilityRole="alert">
              최신 현황을 불러오지 못해 이전 값을 보여 주고 있어요. 당겨서 다시 시도해 주세요.
            </Typography>
          )}
          {pendingQuery.count === undefined && pendingQuery.error !== null && (
            <InlineError subject="도착 예정 수" onRetry={() => void pendingQuery.refetch()} />
          )}
        </View>

        {/* 배너가 없는 것이 '처리 전 신고 없음'으로 읽히지 않게 실패를 따로 알린다. */}
        {openReportCount === undefined && openReports.error !== null && (
          <InlineError subject="처리 전 분실 신고 수" onRetry={() => void openReports.refetch()} />
        )}
        {openReportCount !== undefined && openReportCount > 0 && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`처리 전 분실 신고 ${openReportCount}건, 신고 목록 열기`}
            onPress={() => router.push('/reports')}
            style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
          >
            <SvgXml
              xml={flagXml}
              width={size.iconM}
              height={size.iconM}
              color={colors.textDanger}
            />
            <Typography variant="bodyMStrong" color="textDanger" style={styles.flex}>
              처리 전 분실 신고 {openReportCount}건
            </Typography>
            <Typography variant="caption" color="textDanger">
              확인하기
            </Typography>
          </Pressable>
        )}

        <View style={styles.section}>
          <Typography variant="bodyMStrong" accessibilityRole="header">
            구역별 보관 현황
          </Typography>
          {overview === undefined ? (
            // 재조회가 실패해도 이미 받은 현황은 유지하고, 첫 조회 전·실패 시에만 이 자리를 쓴다.
            <SectionStatus
              subject="보관 현황"
              errorMessage={overviewQuery.error?.message}
              onRetry={() => void overviewQuery.refetch()}
            />
          ) : (
            <>
              <View style={styles.grid}>
                {chunk(overview.zones, ZONE_COLUMNS).map((row) => (
                  <View key={row.map((stock) => stock.zone).join()} style={styles.gridRow}>
                    {row.map((stock) => (
                      <ZoneStockTile
                        key={stock.zone ?? 'none'}
                        stock={stock}
                        selected={stock.zone === selectedZone}
                        onPress={() =>
                          setSelectedZone((current) => (current === stock.zone ? null : stock.zone))
                        }
                      />
                    ))}
                    {/* 마지막 줄이 덜 차도 칸 너비가 같게 빈 자리를 채운다. */}
                    {Array.from({ length: ZONE_COLUMNS - row.length }, (_, index) => (
                      <View key={`empty-${index}`} style={styles.flex} />
                    ))}
                  </View>
                ))}
              </View>

              {selectedStock !== undefined && (
                <Card testID="zone-parcel-list" style={styles.zoneList}>
                  <Typography variant="bodyMStrong">
                    {selectedStock.zone}구역 · {selectedStock.count}개
                  </Typography>
                  {selectedStock.parcels.length === 0 ? (
                    <Typography color="textSecondary">
                      이 구역에 보관 중인 택배가 없어요.
                    </Typography>
                  ) : (
                    selectedStock.parcels.map((parcel, index) => (
                      <View key={parcel.id} style={index > 0 && styles.divided}>
                        <StoredParcelRow parcel={parcel} />
                      </View>
                    ))
                  )}
                </Card>
              )}
            </>
          )}
        </View>

        <UnassignedParcelList
          parcels={unassigned.parcels}
          count={unassigned.count}
          onAssigned={unassigned.markAssigned}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  header: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { justifyContent: 'center', minHeight: size.touchTarget },
  content: {
    gap: spacing['2xl'],
    paddingTop: spacing.sm,
    paddingBottom: spacing['2xl'],
    paddingHorizontal: spacing.lg,
  },
  section: { gap: spacing.md },
  inlineError: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bgDangerSoft,
  },
  grid: { gap: spacing.sm },
  gridRow: { flexDirection: 'row', gap: spacing.sm },
  zoneList: { gap: spacing.md },
  divided: {
    paddingTop: spacing.md,
    borderTopWidth: borderWidth.thin,
    borderTopColor: colors.borderDefault,
  },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: size.statusCard },
  statusMessage: { alignItems: 'center', gap: spacing.sm },
  retry: { alignSelf: 'center', paddingHorizontal: spacing['2xl'] },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  shrink: { flexShrink: 1 },
  flex: { flex: 1 },
}));
