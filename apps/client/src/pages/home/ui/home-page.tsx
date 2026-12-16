import { normalizeInvoiceNumber } from '@taekbae/utils';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { useUnreadNotificationCount } from '@/entities/notification';
import {
  filterParcels,
  PARCEL_FILTERS,
  ParcelCard,
  type ParcelFilter,
  ParcelSummaryCard,
  useMyParcels,
} from '@/entities/parcel';
import { USER_ROLE_LABEL } from '@/entities/user';
import { useAuthStore } from '@/features/auth';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  GlassScreen,
  Icon,
  IconButton,
  makeStyles,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

export function HomePage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
  const userName = useAuthStore((state) => state.user?.name);
  const userRole = useAuthStore((state) => state.user?.role);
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

  const header = (
    <View style={styles.header}>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Typography
            variant="titlePage"
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.name}
          >
            {userRole !== undefined ? (userName ?? '회원') : `${userName ?? '회원'}님`}
          </Typography>
          {userRole !== undefined && (
            <Typography variant="bodyMStrong" color="textSecondary">
              {USER_ROLE_LABEL[userRole]}
            </Typography>
          )}
        </View>
        {/* 로그아웃은 설정 화면으로 옮겼다. 여기에는 자동 로그아웃(토큰 만료 등) 실패 문구만 남는다. */}
        {error !== null && (
          <Typography variant="caption" color="textDanger" accessibilityRole="alert">
            {error}
          </Typography>
        )}
      </View>
      <IconButton
        icon="bell"
        accessibilityLabel={hasUnreadNotifications ? '알림, 안 읽은 알림 있음' : '알림'}
        showDot={hasUnreadNotifications}
        onPress={() => router.push('/notifications')}
      />
      <IconButton
        icon="settings"
        accessibilityLabel="설정"
        onPress={() => router.push('/settings')}
      />
    </View>
  );

  return (
    <GlassScreen style={styles.screen} glass={glass} header={header}>
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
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
        {myParcels.summary && (
          <ParcelSummaryCard
            summary={myParcels.summary}
            footer={
              // 약도·방치자 화면은 탭이 없어 요약 카드 아래 링크로 들어간다.
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="택배 약도 확인하기"
                onPress={() => router.push('/zone')}
                hitSlop={8}
                style={({ pressed }) => [styles.zoneLink, pressed && styles.pressed]}
              >
                <Icon name="map" color="iconDefault" size={size.iconS} />
                <Typography color="textSecondary">보관 구역 약도 보기</Typography>
                <Icon name="chevronRight" color="iconDefault" size={size.iconS} />
              </Pressable>
            }
          />
        )}

        <View style={styles.section}>
          <Typography variant="sectionTitle" accessibilityRole="header">
            내 택배
          </Typography>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            style={styles.filterScroll}
            accessibilityRole="radiogroup"
            accessibilityLabel="내 택배 필터"
          >
            {PARCEL_FILTERS.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={filter === option.value}
                onPress={() => setFilter(option.value)}
              />
            ))}
          </ScrollView>
        </View>

        {myParcels.parcels === undefined ? (
          // 재조회가 실패해도 이미 받은 목록은 유지하고, 첫 조회 전·실패 시에만 이 자리를 쓴다.
          myParcels.error === null ? (
            <Card style={styles.status}>
              <ActivityIndicator
                color={colors.textBrand}
                accessibilityLabel="내 택배를 불러오는 중"
              />
            </Card>
          ) : (
            <EmptyState
              style={styles.empty}
              pose="sit"
              alert
              title="내 택배를 불러오지 못했어요."
              description={myParcels.error.message}
              action={
                <Button label="다시 시도" variant="outline" size="m" onPress={myParcels.refetch} />
              }
            />
          )
        ) : parcels.length === 0 ? (
          <EmptyState
            style={styles.empty}
            title={emptyMessage[filter]}
            description="택배를 등록하면 도착했을 때 알려드려요"
          />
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
    </GlassScreen>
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
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flexShrink: 1 },
  zoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: size.touchTarget / 2,
  },
  section: { gap: spacing.md, paddingTop: spacing.sm },
  // 필터 칩이 화면 끝까지 스크롤되도록 바깥 여백을 상쇄한다.
  filterScroll: { marginHorizontal: -spacing.xl },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.xl },
  // 캐릭터가 필터 칩에 붙어 보이지 않게 위를 띄운다.
  empty: { marginTop: spacing['4xl'] },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
}));
