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
}

/** 설정 목록의 한 줄 (카드 안에 쌓아 쓴다). 시안 없음 — 디자인 미대조. */
export function ListRow({
  title,
  description,
  tone = 'default',
  showChevron = false,
  busy = false,
  disabled,
  accessibilityRole = 'button',
  accessibilityLabel,
  ...props
}: ListRowProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const isDisabled = disabled === true || busy;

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
      {showChevron && (
        <SvgXml
          xml={chevronRightXml}
          width={size.iconXs}
          height={size.iconXs}
          color={colors.textTertiary}
        />
      )}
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
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.bgSurface,
  },
  texts: { flex: 1, gap: spacing['2xs'] },
  pressed: { backgroundColor: colors.bgSubtle },
  disabled: { opacity: opacity.disabled },
}));
