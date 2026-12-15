import { View } from 'react-native';

import { type OverdueRank, OverdueRankRow } from '@/entities/parcel';
import { Card, EmptyState, makeStyles, Typography } from '@/shared/ui';

export interface OverdueRankingSectionProps {
  ranks: OverdueRank[];
}

/** 가져가지 않은 택배 TOP 3 — 제목·설명과 방치 순위 행. */
export function OverdueRankingSection({ ranks }: OverdueRankingSectionProps) {
  const styles = useStyles();

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Typography variant="sectionTitle" accessibilityRole="header">
          가져가지 않은 택배 TOP 3
        </Typography>
      </View>

      {ranks.length === 0 ? (
        <EmptyState title="방치된 택배가 없어요." />
      ) : (
        <Card style={styles.list}>
          {ranks.map((item) => (
            <OverdueRankRow key={item.rank} item={item} />
          ))}
        </Card>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  section: { gap: spacing.md, paddingTop: spacing.sm },
  list: { paddingVertical: spacing.sm },
  header: { gap: spacing.xs, paddingHorizontal: spacing.xs, paddingBottom: spacing.xs },
}));
