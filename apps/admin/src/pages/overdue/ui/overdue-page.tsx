import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { OverdueRankRow, useAdminParcelOverview } from '@/entities/parcel';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  Card,
  GlassScreen,
  makeStyles,
  SectionStatus,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

/** 방치자 — 도착 후 24시간이 지나도록 가져가지 않은 택배를 오래 방치된 순으로 보여 준다. 하단 "방치자" 탭 화면이다. */
export function OverduePage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors } = useTheme();
  const { overview, error, refetch } = useAdminParcelOverview();

  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const onPullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  };

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<TopBar variant="title" title="방치자" />}
    >
      <ScrollView
        testID="overdue-scroll"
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
      >
        {overview === undefined ? (
          <SectionStatus
            subject="방치된 택배"
            errorMessage={error?.message}
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            {error !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                최신 현황을 불러오지 못했어요. 당겨서 다시 시도해 주세요.
              </Typography>
            )}
            <View style={styles.header}>
              <Typography variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
                방치된 택배 {overview.overdue.length}개
              </Typography>
              <Typography variant="caption" color="textTertiary">
                방치 1일 초과
              </Typography>
            </View>
            {overview.overdue.length === 0 ? (
              <Typography color="textTertiary" align="center">
                방치된 택배가 없어요.
              </Typography>
            ) : (
              <Card style={styles.ranks}>
                {overview.overdue.map((parcel, index) => (
                  <OverdueRankRow key={parcel.id} rank={index + 1} parcel={parcel} />
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // 행이 위아래 여백을 가져 카드 여백을 줄인다.
  ranks: { paddingVertical: spacing.sm },
  flex: { flex: 1 },
}));
