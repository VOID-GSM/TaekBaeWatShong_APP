/**
 * 관리자 홈 (메인 탭 `/`).
 * 시안 없음 — 디자인 미대조. 기존 토큰·컴포넌트(Card·Button·Badge·Typography)로 구성했고,
 * 배치·문구·상태 표시는 임의로 정했다 — 디자이너 확인 필요.
 */
import type { Zone } from '@taekbae/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { useOpenLostReportCount } from '@/entities/lost-report';
import {
  type StoredParcel,
  StoredParcelRow,
  useAdminParcelOverview,
  usePendingParcelCount,
  ZoneStockTile,
} from '@/entities/parcel';
import { useAssignParcelZone, ZonePicker } from '@/features/assign-parcel-zone';
import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { flagXml } from '@/shared/assets/flag';
import { confirmAsync } from '@/shared/lib';
import { Button, Card, makeStyles, Typography, useTheme } from '@/shared/ui';
import { ParcelOverviewSummary } from '@/widgets/parcel-overview-summary';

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
  const { assign, pendingParcelId, error: assignError } = useAssignParcelZone();
  const overview = overviewQuery.overview;

  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [pickingParcelId, setPickingParcelId] = useState<number | null>(null);
  const [pickedZone, setPickedZone] = useState<Zone | undefined>(undefined);
  const [failedParcelId, setFailedParcelId] = useState<number | null>(null);
  // 배정에 성공한 택배와 그 시각(ms). 무효화한 목록이 다시 올 때까지 미배정 목록에서 숨겨, 같은 택배를 또 배정하지 못하게 한다
  // (다시 배정하면 서버가 주인에게 구역 배정 알림을 한 번 더 보낸다). 그 뒤에 받은 목록은 서버 값을 그대로 따른다.
  const [assignedAtById, setAssignedAtById] = useState<ReadonlyMap<number, number>>(
    () => new Map(),
  );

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

  const togglePicker = (parcelId: number) => {
    setPickedZone(undefined);
    setFailedParcelId(null);
    setPickingParcelId((current) => (current === parcelId ? null : parcelId));
  };

  const handleAssign = async (parcel: StoredParcel, zone: Zone) => {
    const request = assign(parcel.id, zone);
    // 이미 배정 중이라 막힌 호출 — 실패가 아니므로 진행 중인 배정의 표시를 건드리지 않는다.
    if (request === null) return;

    setPickedZone(zone);
    setFailedParcelId(null);
    const ok = await request;
    if (ok) {
      // 무효화된 목록이 다시 오면 서버 기준으로도 빠지지만, 그 전에 바로 숨긴다.
      setAssignedAtById((current) => new Map(current).set(parcel.id, Date.now()));
      setPickingParcelId(null);
      setPickedZone(undefined);
    } else {
      setFailedParcelId(parcel.id);
    }
  };

  const selectedStock = overview?.zones.find((stock) => stock.zone === selectedZone);
  const unassignedParcels =
    overview?.unassigned.parcels.filter(
      (parcel) => (assignedAtById.get(parcel.id) ?? -1) < overviewQuery.dataUpdatedAt,
    ) ?? [];
  // 숨긴 행 수만큼 빼서 제목·요약 수가 목록과 맞게 한다. 재조회가 오면 서버 수와 같아진다.
  const hiddenAssignedCount = (overview?.unassigned.parcels.length ?? 0) - unassignedParcels.length;
  const unassignedCount =
    overview === undefined
      ? undefined
      : Math.max(0, overview.unassignedCount - hiddenAssignedCount);
  // 배정은 한 번에 하나만 — 겹치면 mutation 상태(처리 중·실패 문구)가 마지막 요청 것만 남아 다른 행에 잘못 붙는다.
  const isAnyAssigning = pendingParcelId !== null;

  const renderUnassignedRow = (parcel: StoredParcel) => {
    const isOpen = pickingParcelId === parcel.id;
    const isAssigning = pendingParcelId === parcel.id;
    const isBlocked = isAnyAssigning && !isAssigning;

    return (
      <Card key={parcel.id} rounded="lg" style={styles.unassignedCard}>
        <StoredParcelRow
          parcel={parcel}
          right={
            <Button
              variant="soft"
              size="small"
              label={isOpen ? '닫기' : '구역 배정'}
              accessibilityLabel={`${parcel.alias} ${isOpen ? '구역 선택 닫기' : '구역 배정'}`}
              accessibilityState={{
                expanded: isOpen,
                disabled: isAssigning || isBlocked,
                busy: isAssigning,
              }}
              loading={isAssigning}
              disabled={isBlocked}
              onPress={() => togglePicker(parcel.id)}
              hitSlop={2}
              style={styles.rowButton}
            />
          }
        />
        {isOpen && (
          <View style={styles.picker}>
            <ZonePicker
              value={pickedZone}
              disabled={isAnyAssigning}
              accessibilityLabel={`${parcel.alias} 보관 구역`}
              onSelect={(zone) => void handleAssign(parcel, zone)}
            />
            {isAssigning && pickedZone !== undefined && (
              <Typography variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
                {pickedZone}구역으로 배정하는 중…
              </Typography>
            )}
            {!isAssigning && failedParcelId === parcel.id && assignError !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {assignError}
              </Typography>
            )}
          </View>
        )}
      </Card>
    );
  };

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
            unassignedCount={unassignedCount}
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

        <View style={styles.section}>
          <Typography variant="bodyMStrong" accessibilityRole="header">
            {unassignedCount === undefined
              ? '구역 미배정 택배'
              : `구역 미배정 택배 ${unassignedCount}개`}
          </Typography>
          {overview === undefined ? (
            // 같은 쿼리라 보관 현황 자리에서 로딩·에러를 보여 준다. 여기서는 한 줄 안내만.
            <Typography color="textTertiary">보관 현황을 불러오면 함께 보여 줘요.</Typography>
          ) : unassignedParcels.length === 0 ? (
            <Card style={styles.status}>
              <Typography color="textSecondary" align="center">
                구역을 배정할 택배가 없어요.
              </Typography>
            </Card>
          ) : (
            unassignedParcels.map(renderUnassignedRow)
          )}
        </View>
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
  unassignedCard: { gap: spacing.md },
  rowButton: { alignSelf: 'center', paddingHorizontal: spacing.lg },
  picker: { gap: spacing.sm },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: size.statusCard },
  statusMessage: { alignItems: 'center', gap: spacing.sm },
  retry: { alignSelf: 'center', paddingHorizontal: spacing['2xl'] },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  shrink: { flexShrink: 1 },
  flex: { flex: 1 },
}));
