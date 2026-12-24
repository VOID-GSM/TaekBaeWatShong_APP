import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';

import { DelegatedParcelCard, useDelegatedParcels } from '@/entities/parcel';
import { useDeclineDelegatedParcel } from '@/features/decline-delegated-parcel';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import {
  Button,
  EmptyState,
  GlassScreen,
  makeStyles,
  ScreenHeader,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

/** 부탁받은 택배 — 홈 요약 카드 아래 링크나 대리 수령 부탁 알림으로 들어온다. 시안 없음 — 디자인 미대조. */
export function DelegatedParcelsPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors } = useTheme();
  const router = useRouter();
  const goBack = useGoBack();
  const { parcels, error, refetch } = useDelegatedParcels();
  const { decline, decliningId, error: declineError } = useDeclineDelegatedParcel();

  // isRefetching 은 백그라운드 재조회에도 true 라, 사용자가 당겼을 때만 스피너를 보여 주려고 따로 둔다.
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const onPullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const renderEmpty = () => {
    if (parcels !== undefined) {
      return (
        <EmptyState
          style={styles.center}
          title="부탁받은 택배가 없어요."
          description="수령했거나 주인이 지정을 바꾸면 목록에서 사라져요"
        />
      );
    }
    if (error === null) {
      return (
        <View style={styles.center}>
          <ActivityIndicator
            color={colors.textBrand}
            accessibilityLabel="부탁받은 택배를 불러오는 중"
          />
        </View>
      );
    }
    return (
      <EmptyState
        style={styles.center}
        pose="sit"
        alert
        title="부탁받은 택배를 불러오지 못했어요."
        description={error.message}
        action={
          <Button label="다시 시도" variant="outline" size="m" onPress={() => void refetch()} />
        }
      />
    );
  };

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<ScreenHeader title="부탁받은 택배" onBack={goBack} />}
    >
      <FlatList
        testID="delegated-parcels-list"
        data={parcels ?? []}
        keyExtractor={(parcel) => String(parcel.id)}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.textBrand}
            colors={[colors.textBrand]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            {parcels !== undefined && parcels.length > 0 && (
              <Typography color="textSecondary">
                도착한 택배는 내 수령 QR을 택배함 키오스크에 보여 주고 가져가면 돼요.
              </Typography>
            )}
            {declineError !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {declineError}
              </Typography>
            )}
          </View>
        }
        ListEmptyComponent={renderEmpty()}
        renderItem={({ item }) => (
          <DelegatedParcelCard
            parcel={item}
            action={
              <View style={styles.actions}>
                {item.status !== 'inTransit' && (
                  <Button
                    label="수령 QR 보기"
                    accessibilityLabel={`${item.name}, 수령 QR 보기`}
                    variant="brand"
                    size="m"
                    style={styles.flex}
                    // 회수 탭으로 이동한다. 탭이라 push 로 쌓지 않는다.
                    onPress={() => router.navigate('/pickup')}
                  />
                )}
                <Button
                  label="거절"
                  accessibilityLabel={`${item.name}, 부탁 거절`}
                  variant="neutral"
                  size="m"
                  style={styles.flex}
                  loading={decliningId === item.id}
                  disabled={decliningId !== null}
                  onPress={() => void decline(item.id)}
                />
              </View>
            }
          />
        )}
      />
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  header: { gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
}));
