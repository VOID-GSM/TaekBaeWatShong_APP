import type { ApiError } from '@taekbae/api';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { useOverdueRanking } from '@/entities/parcel';
import { useGoBack } from '@/shared/hooks';
import {
  Button,
  Card,
  GlassScreen,
  makeStyles,
  ScreenHeader,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';
import { OverdueRankingSection } from '@/widgets/overdue-ranking';

/** 방치 택배 순위 — 홈 요약 카드 아래 "방치 택배 순위 보기"에서 들어온다. */
export function OverdueRankingPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const goBack = useGoBack();
  const ranking = useOverdueRanking();

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<ScreenHeader title="방치 택배 순위" onBack={goBack} />}
    >
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        {/* 재조회 실패 시엔 기존 데이터를 유지한다. */}
        {ranking.ranks ? (
          <OverdueRankingSection ranks={ranking.ranks} />
        ) : (
          <RankingStatus error={ranking.error} onRetry={ranking.refetch} />
        )}
      </ScrollView>
    </GlassScreen>
  );
}

/** 순위를 아직 받지 못했을 때 로딩 또는 에러·다시 시도를 보여준다. */
function RankingStatus({ error, onRetry }: { error: ApiError | null; onRetry: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <Card style={styles.status}>
      {error === null ? (
        <ActivityIndicator
          color={colors.textBrand}
          accessibilityLabel="방치 택배 순위를 불러오는 중"
        />
      ) : (
        <View style={styles.statusMessage}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            방치 택배 순위를 불러오지 못했어요.
          </Typography>
          <Typography color="textSecondary" align="center">
            {error.message}
          </Typography>
          <Button label="다시 시도" variant="outline" size="m" onPress={onRetry} />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  statusMessage: { alignItems: 'center', gap: spacing.sm },
}));
