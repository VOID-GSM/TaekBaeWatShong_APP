import { View } from 'react-native';

import { BrandSurface, Card, type ColorToken, makeStyles, Typography } from '@/shared/ui';

export interface ParcelStatCardProps {
  label: string;
  /** 아직 값이 없으면(요청 중·실패) undefined. */
  value: number | undefined;
  tone?: 'default' | 'danger' | 'brand';
}

const VALUE_COLOR: Record<NonNullable<ParcelStatCardProps['tone']>, ColorToken> = {
  default: 'textPrimary',
  danger: 'textDanger',
  brand: 'textOnBrand',
};

/** 관리자 홈 요약 숫자 하나 (Figma `StatCard`). */
export function ParcelStatCard({ label, value, tone = 'default' }: ParcelStatCardProps) {
  const styles = useStyles();
  const content = (
    <>
      <Typography variant="caption" color={tone === 'brand' ? 'textOnBrand' : 'textSecondary'}>
        {label}
      </Typography>
      <Typography
        variant="displayNumber"
        color={VALUE_COLOR[tone]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value ?? '–'}
      </Typography>
    </>
  );

  return (
    <View
      accessible
      accessibilityLabel={value === undefined ? `${label}, 값 없음` : `${label} ${value}개`}
      style={styles.flex}
    >
      {tone === 'brand' ? (
        <BrandSurface angle={136.86} style={styles.brand}>
          {content}
        </BrandSurface>
      ) : (
        <Card style={styles.card}>{content}</Card>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ radius, spacing }) => ({
  flex: { flex: 1 },
  card: { gap: spacing.xs },
  brand: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.xl },
}));
