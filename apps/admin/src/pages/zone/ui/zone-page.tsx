import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { OverdueRankRow, useAdminParcelOverview } from '@/entities/parcel';
import { useAssignedZones, useZoneAssignment } from '@/features/assign-parcel-zone';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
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
import { ArrivedParcelRow } from '@/widgets/arrived-parcel-row';
import { ZoneMapCard } from '@/widgets/zone-map';

/**
 * 구역별 택배 약도와 방치자 TOP 3 (시안 A6). 홈의 "약도, 방치자 보기"에서 들어온다.
 * 뒤로가기와 구역 미배정 택배는 시안에 없어 기존 컴포넌트로 더했다 — 디자이너 확인 필요.
 */
export function ZonePage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors } = useTheme();
  const goBack = useGoBack();
  const { overview, dataUpdatedAt, error, refetch } = useAdminParcelOverview();
  const { zoneOf, markAssigned } = useAssignedZones(dataUpdatedAt);
  const assignment = useZoneAssignment(markAssigned);
  const unassigned = overview?.unassigned.parcels.filter((parcel) => zoneOf(parcel) === null) ?? [];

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
      header={<TopBar variant="title" title="구역 · 방치자" onBack={goBack} />}
    >
      <ScrollView
        testID="zone-scroll"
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
            subject="구역별 택배"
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
            <ZoneMapCard zones={overview.zones} />
            <View style={styles.section}>
              <Typography variant="sectionTitle" accessibilityRole="header">
                구역 미배정 택배 {unassigned.length}개
              </Typography>
              {unassigned.length === 0 ? (
                <Card rounded="lg">
                  <Typography color="textTertiary" align="center">
                    구역을 배정할 택배가 없어요.
                  </Typography>
                </Card>
              ) : (
                unassigned.map((parcel) => (
                  <ArrivedParcelRow
                    key={parcel.id}
                    parcel={parcel}
                    zone={null}
                    assignment={assignment}
                  />
                ))
              )}
            </View>
            <View style={styles.rankHeader}>
              <Typography variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
                택배 방치자 TOP 3
              </Typography>
              <Typography variant="caption" color="textTertiary">
                방치 1일 초과
              </Typography>
            </View>
            {overview.overdueTop.length === 0 ? (
              <Typography color="textTertiary" align="center">
                방치된 택배가 없어요.
              </Typography>
            ) : (
              <Card style={styles.ranks}>
                {overview.overdueTop.map((parcel, index) => (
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
  section: { gap: spacing.md },
  rankHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // 행이 위아래 여백을 가져 카드 여백을 줄인다.
  ranks: { paddingVertical: spacing.sm },
  flex: { flex: 1 },
}));
