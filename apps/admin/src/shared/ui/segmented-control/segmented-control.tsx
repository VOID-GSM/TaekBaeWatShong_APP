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
}

/** 화면 안 보기 전환 (Figma `Segmented 2`·`Segmented3`). 선택된 칸만 흰 배경 + 카드 그림자 + 굵은 글자. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const styles = useStyles();

  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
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

const useStyles = makeStyles(({ colors, radius, shadow, spacing }) => ({
  track: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.bgSegmentTrack,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  selected: { backgroundColor: colors.bgSurface, ...shadow.card },
}));
