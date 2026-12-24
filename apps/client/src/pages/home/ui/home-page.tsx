import { normalizeInvoiceNumber } from '@taekbae/utils';
import { useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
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

import { useFocusParcel } from '../model/use-focus-parcel';
import { useFocusParcelParam } from '../model/use-focus-parcel-param';

export function HomePage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors, size, spacing } = useTheme();
  const userName = useAuthStore((state) => state.user?.name);
  const userRole = useAuthStore((state) => state.user?.role);
  const error = useAuthStore((state) => state.error);
  const [filter, setFilter] = useState<ParcelFilter>('latest');
  const router = useRouter();
  const myParcels = useMyParcels();
  const parcels = myParcels.parcels ? filterParcels(myParcels.parcels, filter) : [];
  const hasUnreadNotifications = useUnreadNotificationCount() > 0;
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 사용자용 택배 상세 화면이 없어, 알림으로 들어온 택배는 홈 목록에서 찾아 보여 준다.
  const focusParam = useFocusParcelParam();
  const focus = useFocusParcel({
    focusParcelId: focusParam.focusParcelId,
    parcels: myParcels.parcels,
    scrollRef,
    topInset: glass.height + spacing.md,
    onFocusStart: () => setFilter('latest'),
    onFocusParcelHandled: focusParam.clear,
  });

  // 분실 신고 화면은 운송장 번호(숫자만)로 내 택배를 찾는다.
  const openReportLost = (trackingNumber: string) =>
    router.push({
      pathname: '/report/[invoiceNumber]',
      params: { invoiceNumber: normalizeInvoiceNumber(trackingNumber) },
    });

  const openDelegate = (invoiceNumber: string) =>
    router.push({ pathname: '/delegate/[invoiceNumber]', params: { invoiceNumber } });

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
        ref={scrollRef}
        onScrollBeginDrag={focus.stopAutoScroll}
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
        {focus.isMissing && (
          <Card style={styles.missing} accessibilityRole="alert">
            <View style={styles.flex}>
              <Typography variant="bodyMStrong">알림의 택배를 찾을 수 없어요.</Typography>
              <Typography variant="caption" color="textSecondary">
                삭제됐거나 더 이상 내 택배 목록에 없어요.
              </Typography>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="안내 닫기"
              onPress={focus.dismissMissing}
              hitSlop={12}
            >
              <Typography variant="bodyMStrong" color="textBrand">
                닫기
              </Typography>
            </Pressable>
          </Card>
        )}

        {myParcels.summary && (
          <ParcelSummaryCard
            summary={myParcels.summary}
            footer={
              // 방치 택배 순위·부탁받은 택배 화면은 탭이 없어 요약 카드 아래 링크로 들어간다.
              <View style={styles.links}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="방치 택배 순위 보기"
                  onPress={() => router.push('/overdue-ranking')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.rankingLink, pressed && styles.pressed]}
                >
                  <Icon name="alert" color="iconDefault" size={size.iconS} />
                  <Typography color="textSecondary">방치 택배 순위 보기</Typography>
                  <Icon name="chevronRight" color="iconDefault" size={size.iconS} />
                </Pressable>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="부탁받은 택배 보기"
                  onPress={() => router.push('/delegated-parcels')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.rankingLink, pressed && styles.pressed]}
                >
                  <Icon name="package" color="iconDefault" size={size.iconS} />
                  <Typography color="textSecondary">부탁받은 택배 보기</Typography>
                  <Icon name="chevronRight" color="iconDefault" size={size.iconS} />
                </Pressable>
              </View>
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
                onPress={() => {
                  setFilter(option.value);
                  focus.clearHighlight();
                }}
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
            <View
              key={parcel.id}
              onLayout={(event) => focus.onCardLayout(parcel.id, event.nativeEvent.layout.y)}
            >
              <ParcelCard
                parcel={parcel}
                highlighted={parcel.id === focus.highlightedId}
                // 회수 탭으로 이동한다. 탭이라 push 로 쌓지 않는다.
                onRetrieve={() => router.navigate('/pickup')}
                onReportLost={() => openReportLost(parcel.trackingNumber)}
                onManageDelegate={() => openDelegate(parcel.trackingNumber)}
              />
            </View>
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
  // 링크마다 hitSlop 이 8 이라, 누르는 영역이 겹치지 않게 그 두 배를 띄운다.
  links: { gap: spacing.lg },
  rankingLink: {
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
  missing: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
}));
