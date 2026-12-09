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

/**
 * 보관 구역 A~F 중 하나를 고르는 칩 6개.
 * 시안 없음 — 디자인 미대조. 칩 하나가 최소 터치 영역(44pt)을 채우도록 한 줄에 나눠 놓았다.
 */
export function ZonePicker({
  value,
  onSelect,
  disabled = false,
  accessibilityLabel = '보관 구역',
}: ZonePickerProps) {
  const styles = useStyles();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {ZONES.map((zone) => {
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
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  row: { flexDirection: 'row', gap: spacing.sm },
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
  selected: { borderColor: colors.bgBrandEnd, backgroundColor: colors.bgBrandEnd },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
