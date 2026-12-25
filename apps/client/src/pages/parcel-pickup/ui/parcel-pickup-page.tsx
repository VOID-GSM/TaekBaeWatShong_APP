import { formatInvoiceNumber, formatMonthDayTime } from '@taekbae/utils';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import {
  type ClaimedParcel,
  ClaimedParcelRow,
  useDelegatedParcels,
  useRecentlyClaimedParcels,
} from '@/entities/parcel';
import { useAuthStore } from '@/features/auth';
import { PickupQrPanel } from '@/features/issue-pickup-qr';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Badge,
  EmptyState,
  GlassScreen,
  makeStyles,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

/**
 * 택배 회수. 학생·선생님이 직접 바코드를 찍지 않고, 내 수령 QR 을 택배함 키오스크에 보여 준다.
 * 키오스크가 QR 을 찍고 택배를 회수하면 아래 '방금 회수한 택배'에 올라온다.
 */
export function ParcelPickupPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors } = useTheme();
  // 탭 레이아웃은 로그인한 동안만 마운트되어 user 가 있다.
  const user = useAuthStore((state) => state.user);
  // 탭 화면은 다른 탭으로 가도 언마운트되지 않는다 — 보이는 동안만 회수 목록을 다시 불러온다.
  const [isScreenFocused, setScreenFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      return () => setScreenFocused(false);
    }, []),
  );
  const pollInterval = isScreenFocused ? RECENT_POLL_INTERVAL_MS : false;
  const recent = useRecentlyClaimedParcels({ pollInterval });
  // 부탁받은 택배는 회수해도 내 회수 목록에 오지 않고, 부탁받은 목록에서 빠지기만 한다.
  const delegated = useDelegatedParcels({ pollInterval });
  // 키오스크가 찍은 QR 은 바로 폐기된다. 두 목록이 바뀌면(= 방금 찍혀 회수됨) 새 QR 을 받게 한다.
  // 첫 로딩으로 값이 채워지는 것을 회수로 보지 않게, 두 목록의 첫 요청이 모두 끝난 뒤부터 비교한다.
  const isDelegatedPending = delegated.parcels === undefined && delegated.error === null;
  const refreshKey =
    recent.isPending || isDelegatedPending
      ? undefined
      : [
          recent.parcels.map(({ parcel }) => parcel.id).join(','),
          (delegated.parcels ?? []).map(({ id }) => id).join(','),
        ].join('|');

  const header = (
    <View style={styles.header}>
      {/* 수령 QR(`POST /parcel/claim-qr`)은 학생·선생님 모두 받을 수 있다. */}
      {user && (
        <PickupQrPanel
          userId={user.id}
          name={user.name}
          enabled={isScreenFocused}
          refreshKey={refreshKey}
        />
      )}
      <View style={styles.sectionHeader}>
        <Typography variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
          방금 회수한 택배
        </Typography>
        {recent.parcels.length > 0 && <Badge size="s" label={`${recent.parcels.length}건`} />}
      </View>
    </View>
  );

  const empty = recent.isPending ? (
    <ActivityIndicator color={colors.iconBrand} style={styles.status} />
  ) : recent.error ? (
    <View style={styles.status}>
      <Typography color="textSecondary" align="center">
        회수한 택배를 불러오지 못했어요.
      </Typography>
      <Pressable accessibilityRole="button" onPress={recent.refetch} hitSlop={12}>
        <Typography variant="bodyMStrong" color="textBrand" align="center">
          다시 시도
        </Typography>
      </Pressable>
    </View>
  ) : (
    <EmptyState title="오늘 회수한 택배가 아직 없어요" />
  );

  return (
    <GlassScreen style={styles.screen} glass={glass} header={<TopBar title="택배 회수" />}>
      <View style={styles.flex}>
        <FlatList
          data={recent.parcels}
          keyExtractor={keyExtractor}
          renderItem={({ item }) => (
            <ClaimedParcelRow
              invoiceNumber={formatInvoiceNumber(item.parcel.invoiceNumber)}
              meta={formatMeta(item)}
              claimedAt={item.claimedAt}
            />
          )}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
          scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </GlassScreen>
  );
}

/** 스캐너에서 회수하면 목록에 올라오기까지 걸리는 최대 시간 */
const RECENT_POLL_INTERVAL_MS = 5000;

const keyExtractor = (item: ClaimedParcel) => String(item.parcel.id);

function formatMeta({ parcel, arrivedAt }: ClaimedParcel): string {
  const parts = [parcel.ownerName, arrivedAt && `도착 ${formatMonthDayTime(arrivedAt)}`];
  return parts.filter(Boolean).join(' · ');
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  header: { gap: spacing['2xl'], paddingBottom: spacing.xs },
  sectionHeader: { flexDirection: 'row', alignItems: 'center' },
  status: { paddingVertical: spacing['2xl'], gap: spacing.sm },
  flex: { flex: 1 },
}));
