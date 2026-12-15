import { Pressable, View } from 'react-native';

import { type ColorToken, makeStyles, ScanIllustration, Typography, useTheme } from '@/shared/ui';

export interface ScannerHeroProps {
  /** 스캐너 입력을 받을 수 있다 (숨은 입력칸에 포커스가 있다) */
  isReady: boolean;
  /** 요청 중일 때 상태 문구 (예: '확인 중…'). 없으면 연결 상태를 보여 준다. */
  busyLabel?: string | null;
  /** 스캐너 입력이 끊겼을 때 눌러서 다시 연결한다 */
  onReconnect: () => void;
}

/** 회수 화면 상단 스캐너 안내. 아래 목록과 구분되게 연한 살구 면 위에 둔다. 바코드를 훑는 그림 + 안내 + 연결 상태 한 줄. */
export function ScannerHero({ isReady, busyLabel, onReconnect }: ScannerHeroProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const status: { label: string; dot: ColorToken; text: ColorToken } = busyLabel
    ? { label: busyLabel, dot: 'iconBrand', text: 'textBrand' }
    : isReady
      ? { label: '스캐너 연결됨', dot: 'statusSuccess', text: 'textSuccess' }
      : { label: '눌러서 스캐너 연결', dot: 'iconMuted', text: 'textSecondary' };

  return (
    <Pressable
      onPress={onReconnect}
      disabled={isReady}
      // 연결된 상태에서는 누를 일이 없으므로 '비활성 버튼'으로 읽히지 않게 버튼 역할을 뺀다.
      accessibilityRole={isReady ? undefined : 'button'}
      // 라벨이 자식 글자를 대신하므로 상태도 함께 읽히게 한다.
      accessibilityLabel={`스캐너로 바코드를 찍어주세요. ${busyLabel ?? (isReady ? '스캐너 연결됨' : '스캐너 연결 안 됨')}`}
      accessibilityHint={isReady ? undefined : '눌러서 스캐너를 다시 연결해요'}
      accessibilityState={{ busy: Boolean(busyLabel) }}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <View style={styles.hero}>
        <ScanIllustration />
        <View style={styles.texts}>
          <Typography variant="sectionTitle" align="center">
            스캐너로 바코드를 찍어주세요
          </Typography>
        </View>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: colors[status.dot] }]} />
          <Typography variant="bodyMStrong" color={status.text}>
            {status.label}
          </Typography>
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, spacing }) => ({
  hero: {
    alignItems: 'center',
    gap: spacing.xl,
    paddingVertical: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgBrandSoft,
  },
  texts: { gap: spacing.xs },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xsPlus,
  },
  dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.full },
  pressed: { opacity: opacity.pressed },
}));
