import { normalizeInvoiceNumber } from '@taekbae/utils';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useUnreadNotificationCount } from '@/entities/notification';
import {
  filterParcels,
  PARCEL_FILTERS,
  ParcelCard,
  type ParcelFilter,
  ParcelSummaryCard,
  useMyParcels,
} from '@/entities/parcel';
import { useAuthStore } from '@/features/auth';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Button,
  Card,
  Icon,
  IconButton,
  makeStyles,
  SelectMenu,
  Typography,
  useTheme,
} from '@/shared/ui';

export function HomePage() {
  const styles = useStyles();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
  const userName = useAuthStore((state) => state.user?.name);
  const error = useAuthStore((state) => state.error);
  const [filter, setFilter] = useState<ParcelFilter>('latest');
  const router = useRouter();
  const myParcels = useMyParcels();
  const parcels = myParcels.parcels ? filterParcels(myParcels.parcels, filter) : [];
  const hasUnreadNotifications = useUnreadNotificationCount() > 0;

  // 분실 신고 화면은 운송장 번호(숫자만)로 내 택배를 찾는다.
  const openReportLost = (trackingNumber: string) =>
    router.push({
      pathname: '/report/[invoiceNumber]',
      params: { invoiceNumber: normalizeInvoiceNumber(trackingNumber) },
    });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Typography variant="bodyL" color="textSecondary">
            안녕하세요 👋
          </Typography>
          <Typography variant="titlePage" accessibilityRole="header">
            {userName ?? '회원'}님
          </Typography>
          {/* 로그아웃은 설정 화면으로 옮겼다. 여기에는 자동 로그아웃(토큰 만료 등) 실패 문구만 남는다. */}
          {error !== null && (
            <Typography variant="caption" color="textDanger" accessibilityRole="alert">
              {error}
            </Typography>
          )}
        </View>
        {/* 약도·방치자 화면으로 가는 탭이 없어 인사말 옆에 눈에 덜 띄는 링크로 둔다. */}
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/zone')}
          hitSlop={{ left: 8, right: 8 }}
          style={({ pressed }) => [styles.zoneLink, pressed && styles.pressed]}
        >
          <Typography variant="caption" color="textTertiary">
            택배 약도 확인하기
          </Typography>
          <Icon name="chevronRight" size={size.iconS} />
        </Pressable>
        <IconButton
          icon="bell"
          accessibilityLabel={hasUnreadNotifications ? '알림, 안 읽은 알림 있음' : '알림'}
          showDot={hasUnreadNotifications}
          onPress={() => router.push('/notifications')}
        />
        {/* 설정 시안이 없어 알림 버튼 옆에 같은 모양의 톱니 버튼으로 둔다 — 디자인 미대조. */}
        <IconButton
          icon="settings"
          accessibilityLabel="설정"
          onPress={() => router.push('/settings')}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={myParcels.isRefetching}
            onRefresh={myParcels.refetch}
            tintColor={colors.textBrand}
          />
        }
      >
        {myParcels.summary && <ParcelSummaryCard summary={myParcels.summary} />}

        <View style={styles.listHeader}>
          <Typography variant="bodyMStrong" style={styles.flex}>
            내 택배
          </Typography>
          <SelectMenu
            value={filter}
            options={PARCEL_FILTERS}
            onChange={setFilter}
            accessibilityLabel="내 택배 필터"
          />
        </View>

        {myParcels.parcels === undefined ? (
          // 재조회가 실패해도 이미 받은 목록은 유지하고, 첫 조회 전·실패 시에만 이 자리를 쓴다.
          <Card style={styles.status}>
            {myParcels.error === null ? (
              <ActivityIndicator
                color={colors.textBrand}
                accessibilityLabel="내 택배를 불러오는 중"
              />
            ) : (
              <View style={styles.statusMessage}>
                <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
                  내 택배를 불러오지 못했어요.
                </Typography>
                <Typography color="textSecondary" align="center">
                  {myParcels.error.message}
                </Typography>
                <Button label="다시 시도" variant="outline" size="m" onPress={myParcels.refetch} />
              </View>
            )}
          </Card>
        ) : parcels.length === 0 ? (
          <Typography variant="bodyMStrong" color="textTertiary" align="center">
            {emptyMessage[filter]}
          </Typography>
        ) : (
          parcels.map((parcel) => (
            <ParcelCard
              key={parcel.id}
              parcel={parcel}
              // 회수 탭으로 이동한다. 탭이라 push 로 쌓지 않는다.
              onRetrieve={() => router.navigate('/pickup')}
              onReportLost={() => openReportLost(parcel.trackingNumber)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const emptyMessage: Record<ParcelFilter, string> = {
  latest: '아직 등록된 택배가 없어요.',
  claimed: '최근 수령한 택배가 없어요.',
  arrived: '보관 중인 택배가 없어요.',
  pending: '도착 예정인 택배가 없어요.',
};

const useStyles = makeStyles(({ colors, opacity, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  listHeader: { flexDirection: 'row', alignItems: 'center' },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  statusMessage: { alignItems: 'center', gap: spacing.sm },
  zoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2xs'],
    minHeight: size.touchTarget,
  },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
}));
