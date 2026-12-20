import type { Zone } from '@taekbae/types';
import { Pressable, View } from 'react-native';

import { ZONES } from '@/entities/parcel';
import { makeStyles, Typography } from '@/shared/ui';

export interface ZonePickerProps {
  /** 선택된 구역. 아직 고르지 않았으면 비워 둔다. */
  value?: Zone;
  onSelect: (zone: Zone) => void;
  disabled?: boolean;
  /** 스크린 리더가 읽는 묶음 이름. 예: `겨울 패딩 보관 구역`. */
  accessibilityLabel?: string;
}

/** 한 줄에 놓는 구역 칩 수. 도착 스캔 화면의 구역 선택과 같은 기준이다. */
const ZONE_COLUMNS = 3;

/** 구역 칩을 `ZONE_COLUMNS` 개씩 나눈 줄들. */
const ZONE_ROWS: readonly (readonly Zone[])[] = Array.from(
  { length: Math.ceil(ZONES.length / ZONE_COLUMNS) },
  (_, row) => ZONES.slice(row * ZONE_COLUMNS, (row + 1) * ZONE_COLUMNS),
);

/**
 * 보관 구역 A~F 중 하나를 고르는 칩 6개.
 * 시안 없음 — 디자인 미대조. 좁은 화면에서도 칩이 최소 터치 영역(44pt)을 넘고 모두 같은 크기가 되도록
 * 고정 열 수 그리드로 놓는다.
 */
export function ZonePicker({
  value,
  onSelect,
  disabled = false,
  accessibilityLabel = '보관 구역',
}: ZonePickerProps) {
  const styles = useStyles();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.grid}
    >
      {ZONE_ROWS.map((row) => (
        <View key={row.join()} style={styles.row}>
          {row.map((zone) => {
            const selected = zone === value;
            return (
              <Pressable
                key={zone}
                accessibilityRole="radio"
                accessibilityLabel={`${zone}구역`}
                accessibilityState={{ checked: selected, disabled }}
                disabled={disabled}
                onPress={() => onSelect(zone)}
                style={({ pressed }) => [
                  styles.chip,
                  selected && styles.selected,
                  pressed && styles.pressed,
                  disabled && styles.disabled,
                ]}
              >
                <Typography variant="bodyMStrong" color={selected ? 'textOnBrand' : 'textPrimary'}>
                  {zone}
                </Typography>
              </Pressable>
            );
          })}
          {/* 마지막 줄이 덜 차도 칩이 늘어나지 않게 빈 칸으로 채운다. */}
          {Array.from({ length: ZONE_COLUMNS - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
  chip: {
    flex: 1,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
  },
  selected: { borderColor: colors.bgBrand, backgroundColor: colors.bgBrand },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
