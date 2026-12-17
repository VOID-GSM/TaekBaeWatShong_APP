import { Pressable, View } from 'react-native';

import { makeStyles } from '../theme';
import { Typography } from '../typography';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  /** 선택된 값. `null` 이면 아무 칸도 고르지 않은 상태(폼에서 꼭 고르게 할 때)다. */
  value: T | null;
  onChange: (value: T) => void;
  /**
   * 스크린 리더에 읽히는 역할. `tab`(기본): 화면 안 보기 전환. `radio`: 폼에서 하나를 고르는 항목 —
   * `radiogroup`/`radio` + `checked` 로 읽힌다.
   */
  role?: 'tab' | 'radio';
  /** 묶음 이름(`role` 이 `radio` 일 때 스크린 리더가 읽는 항목 이름). */
  accessibilityLabel?: string;
  /** 고를 수 없게 잠근다(예: 요청 중). */
  disabled?: boolean;
}

/**
 * 화면 안 보기 전환·폼의 하나 고르기 (Figma `Segmented 2`·`Segmented3`). 선택된 칸만 흰 배경 + 카드 그림자 + 굵은 글자.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  role = 'tab',
  accessibilityLabel,
  disabled = false,
}: SegmentedControlProps<T>) {
  const styles = useStyles();
  const isRadio = role === 'radio';

  return (
    <View
      style={[styles.track, disabled && styles.disabled]}
      accessibilityRole={isRadio ? 'radiogroup' : 'tablist'}
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={role}
            accessibilityState={isRadio ? { checked: selected, disabled } : { selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            // 시안 높이(38)를 유지하면서 트랙 여백까지 눌리게 해 터치 영역을 44 이상으로 넓힌다.
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.segment, selected && styles.selected]}
          >
            <Typography
              variant={selected ? 'bodyMStrong' : 'bodyM'}
              color={selected ? 'textPrimary' : 'textSecondary'}
              numberOfLines={1}
            >
              {option.label}
            </Typography>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, shadow, spacing }) => ({
  track: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.bgSegmentTrack,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  selected: { backgroundColor: colors.bgSurface, ...shadow.card },
  disabled: { opacity: opacity.disabled },
}));
