import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';

import { useAdminParcelOverview } from '@/entities/parcel';
import { useBottomScrollInset } from '@/shared/hooks';
import {
  GlassScreen,
  makeStyles,
  SectionStatus,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';
import { ZoneMapCard } from '@/widgets/zone-map';

/**
 * 구역별 택배 약도 (시안 A6). 하단 "택배 위치" 탭 화면이다.
 * 방치자 목록은 "방치자" 탭(`OverduePage`)으로 나눴다.
 */
export function ZonePage() {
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
      header={<TopBar variant="title" title="택배 위치" />}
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
}));
