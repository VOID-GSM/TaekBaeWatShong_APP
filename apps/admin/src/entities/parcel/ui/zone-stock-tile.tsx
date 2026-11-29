import { Pressable, type PressableProps, View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import type { ZoneStock } from '../model/parcel-overview';

export interface ZoneStockTileProps extends Omit<PressableProps, 'children' | 'style'> {
  stock: ZoneStock;
  selected: boolean;
}

/** 구역 이름(`A구역`). 미배정 묶음은 쓰지 않지만 null 이 와도 깨지지 않게 한다. */
const zoneName = (zone: string | null) => (zone === null ? '미배정' : `${zone}구역`);

/**
 * 관리자 홈 구역별 보관 현황 칸 하나 — 구역 문자 · 보관 수 · 방치 수(있을 때만).
 * 시안 없음 — 디자인 미대조. 기존 토큰(카드 배경·그림자, 브랜드 강조색)으로 구성했다.
 */
export function ZoneStockTile({ stock, selected, ...props }: ZoneStockTileProps) {
  const styles = useStyles();
  const name = zoneName(stock.zone);
  const overdueLabel = stock.overdueCount > 0 ? `, 방치 ${stock.overdueCount}개` : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, 보관 ${stock.count}개${overdueLabel}`}
      accessibilityHint={selected ? '목록을 접어요' : '이 구역의 택배 목록을 펼쳐요'}
      accessibilityState={{ selected, expanded: selected }}
      {...props}
      style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}
    >
      <Typography variant="headingH2" color={selected ? 'textBrand' : 'textPrimary'}>
        {stock.zone ?? '–'}
      </Typography>
      <Typography variant="bodyMStrong">{stock.count}개</Typography>
      {stock.overdueCount > 0 ? (
        <Typography variant="micro" color="textDanger">
          방치 {stock.overdueCount}
        </Typography>
      ) : (
        // 칸 높이를 맞추려고 방치 줄 자리를 비워 둔다.
        <View style={styles.placeholder} />
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(
  ({ borderWidth, colors, opacity, radius, shadow, size, spacing, typography }) => ({
    tile: {
      flex: 1,
      minHeight: size.zoneTile,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      // 선택 여부와 관계없이 크기가 같게 테두리 두께를 항상 확보한다.
      borderWidth: borderWidth.selected,
      borderColor: 'transparent',
      backgroundColor: colors.bgSurface,
      ...shadow.card,
    },
    selected: { borderColor: colors.borderSelected, backgroundColor: colors.bgBrandSoft },
    pressed: { opacity: opacity.pressed },
    placeholder: { height: typography.micro.lineHeight },
  }),
);
