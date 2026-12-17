import type { ReactNode } from 'react';
import { Pressable, type PressableProps, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { chevronRightXml } from '../../assets/chevron-right';
import { makeStyles, useTheme } from '../theme';
import { Typography } from '../typography';

export interface ListRowProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  /** 제목 아래 보조 문구 */
  description?: string;
  /** danger: 로그아웃처럼 되돌리기 어려운 항목 (빨간 제목, 화살표 없음). */
  tone?: 'default' | 'danger';
  /** 다른 화면으로 이동하는 항목이면 오른쪽 화살표를 그린다. */
  showChevron?: boolean;
  /** 누른 뒤 처리 중 — 비활성 + busy 로 읽힌다. */
  busy?: boolean;
  /** 오른쪽에 보여 줄 값 (예: 앱 버전). 제목과 함께 한 문장으로 읽힌다. */
  value?: string;
  /**
   * 오른쪽에 둘 조작 요소 (예: 스위치). 스크린 리더가 따로 초점을 잡으므로
   * 요소 자체에 accessibilityLabel 을 단다.
   */
  accessory?: ReactNode;
}

/**
 * 설정 목록의 한 줄 (카드 안에 쌓아 쓴다). 시안 없음 — 디자인 미대조.
 * `onPress` 가 없으면 누를 수 없는 정보 행으로 그린다.
 */
export function ListRow({
  title,
  description,
  tone = 'default',
  showChevron = false,
  busy = false,
  value,
  accessory,
  disabled,
  accessibilityRole = 'button',
  accessibilityLabel,
  ...props
}: ListRowProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const isDisabled = disabled === true || busy;

  const content = (
    <>
      <View style={styles.texts}>
        <Typography
          variant="bodyMStrong"
          color={tone === 'danger' ? 'textDanger' : 'textPrimary'}
          numberOfLines={1}
        >
          {title}
        </Typography>
        {description !== undefined && (
          <Typography variant="caption" color="textSecondary">
            {description}
          </Typography>
        )}
      </View>
      {value !== undefined && (
        <Typography color="textSecondary" numberOfLines={1}>
          {value}
        </Typography>
      )}
      {accessory}
      {showChevron && (
        <SvgXml
          xml={chevronRightXml}
          width={size.iconXs}
          height={size.iconXs}
          color={colors.textTertiary}
        />
      )}
    </>
  );

  if (props.onPress === undefined) {
    // 조작 요소가 있는 행은 그 요소가 초점을 받아야 하므로 행 전체를 한 요소로 묶지 않는다.
    const isGrouped = accessory === undefined;
    return (
      <View
        accessible={isGrouped}
        accessibilityLabel={
          isGrouped
            ? (accessibilityLabel ?? [title, value, description].filter(Boolean).join(', '))
            : undefined
        }
        style={styles.row}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={description}
      accessibilityState={{ disabled: isDisabled, busy }}
      {...props}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {content}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, size, spacing }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    // 카드와 같은 둥글기. 배경을 칠하면 카드 모서리 테두리 선을 덮으므로 비워 둔다.
    borderRadius: radius['2xl'],
  },
  texts: { flex: 1, gap: spacing['2xs'] },
  pressed: { backgroundColor: colors.bgSubtle },
  disabled: { opacity: opacity.disabled },
}));
