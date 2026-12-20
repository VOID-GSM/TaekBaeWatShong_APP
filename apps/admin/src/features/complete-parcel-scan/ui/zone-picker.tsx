import { Pressable, View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import { PARCEL_ZONES, type ParcelZone } from '../model/arrival-scan';

export interface ZonePickerProps {
  value: ParcelZone | null;
  onChange: (zone: ParcelZone | null) => void;
}

interface ZoneOption {
  value: ParcelZone | null;
  label: string;
  a11yLabel: string;
}

/** 한 줄에 놓는 구역 버튼 수. 화면 폭과 상관없이 같은 열 수로 나눠 버튼 크기를 통일한다. */
const ZONE_COLUMNS = 3;

const NONE_OPTION: ZoneOption = { value: null, label: '선택 안 함', a11yLabel: '구역 선택 안 함' };
const ZONE_OPTIONS: readonly ZoneOption[] = PARCEL_ZONES.map((zone) => ({
  value: zone,
  label: zone,
  a11yLabel: `${zone} 구역`,
}));

/** `선택 안 함` 한 줄 + 구역 버튼을 `ZONE_COLUMNS` 개씩 나눈 줄들. */
const OPTION_ROWS: readonly (readonly ZoneOption[])[] = [
  [NONE_OPTION],
  ...Array.from({ length: Math.ceil(ZONE_OPTIONS.length / ZONE_COLUMNS) }, (_, row) =>
    ZONE_OPTIONS.slice(row * ZONE_COLUMNS, (row + 1) * ZONE_COLUMNS),
  ),
];

/** 도착 처리하면서 함께 저장할 보관 구역. 고르지 않으면 구역을 바꾸지 않는다. */
export function ZonePicker({ value, onChange }: ZonePickerProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Typography variant="sectionTitle">보관 구역</Typography>
      </View>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="보관 구역">
        {OPTION_ROWS.map((row, rowIndex) => (
          <View key={row.map((option) => option.label).join()} style={styles.row}>
            {row.map((option) => {
              const selected = option.value === value;
              return (
                <Pressable
                  key={option.label}
                  accessibilityRole="radio"
                  accessibilityLabel={option.a11yLabel}
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => {
                    if (!selected) onChange(option.value);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.selected,
                    pressed && !selected && styles.pressed,
                  ]}
                >
                  <Typography
                    variant="bodyMStrong"
                    color={selected ? 'textOnDark' : 'textPrimary'}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Typography>
                </Pressable>
              );
            })}
            {/* 구역 줄의 마지막 줄이 덜 차도 버튼이 늘어나지 않게 빈 칸으로 채운다. */}
            {rowIndex > 0 &&
              Array.from({ length: ZONE_COLUMNS - row.length }, (_, index) => (
                <View key={`empty-${index}`} style={styles.cell} />
              ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  container: { alignSelf: 'stretch', gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.sm },
  options: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  // 같은 줄의 칸은 너비를 똑같이 나눈다(빈 칸 포함).
  cell: { flex: 1 },
  option: {
    flex: 1,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.bgNeutralSoft,
  },
  // 색을 더하지 않고 먹색으로만 선택을 표시한다.
  selected: { backgroundColor: colors.bgDark },
  pressed: { opacity: opacity.pressed },
}));
