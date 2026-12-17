import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { type ZoneStock, ZoneTile } from '@/entities/parcel';
import { mapXml } from '@/shared/assets/map';
import { Badge, Card, makeStyles, Typography, useTheme } from '@/shared/ui';

export interface ZoneMapCardProps {
  /** A~F 순서. 앞 절반이 왼쪽 선반, 나머지가 오른쪽 선반이다. */
  zones: readonly ZoneStock[];
}

/** 선반 하나의 칸 수 (A~C / D~F). */
const SHELF_SIZE = 3;

/** 구역별 택배 약도 (Figma `Zone card`). 총 개수는 약도에 보이는 칸의 합이라 구역 미배정은 세지 않는다. */
export function ZoneMapCard({ zones }: ZoneMapCardProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const total = zones.reduce((sum, stock) => sum + stock.count, 0);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <SvgXml
          xml={mapXml}
          width={size.iconHeading}
          height={size.iconHeading}
          color={colors.textBrand}
        />
        <Typography variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
          구역별 택배
        </Typography>
        <Badge label={`총 ${total}개`} />
      </View>
      <View style={styles.shelves}>
        <Shelf title="왼쪽 선반" zones={zones.slice(0, SHELF_SIZE)} />
        <Shelf title="오른쪽 선반" zones={zones.slice(SHELF_SIZE)} />
      </View>
    </Card>
  );
}

function Shelf({ title, zones }: { title: string; zones: readonly ZoneStock[] }) {
  const styles = useStyles();

  return (
    <View style={styles.shelf}>
      <Typography variant="caption" color="textSecondary" align="center">
        {title}
      </Typography>
      {zones.map((stock) => (
        <ZoneTile key={stock.zone} stock={stock} />
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shelves: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  shelf: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.bgNeutralSoft,
  },
  flex: { flex: 1 },
}));
