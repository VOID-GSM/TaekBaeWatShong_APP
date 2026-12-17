import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, makeStyles, Typography, useTheme } from '@/shared/ui';

import type { ClaimResult } from '../model/use-claim-parcel-by-scan';

export interface ClaimResultToastProps {
  result: ClaimResult | null;
}

/**
 * 스캔 결과 안내. 하단 탭 바 바로 위에 떠서 잠시 뒤 사라진다(시간은 `useClaimParcelByScan` 이 관리).
 * 위쪽에 두면 노치와 떠 있는 헤더(`GlassScreen`) 뒤에 가려지고, 바코드 카메라도 덮는다.
 * 시안에 없는 요소라 기존 토큰(성공·위험 연한 배경)으로 구성했다 — 디자이너 확인 필요.
 */
export function ClaimResultToast({ result }: ClaimResultToastProps) {
  const styles = useStyles();
  const { size, spacing } = useTheme();
  // 탭 화면의 아래 inset 은 떠 있는 탭 바가 차지하는 높이다(탭 레이아웃이 바꿔 준다).
  const { bottom } = useSafeAreaInsets();
  const isSuccess = result?.type === 'success';

  // 바깥 View 는 항상 두고 안쪽만 바꿔야 사라질 때 exiting 애니메이션이 재생된다.
  return (
    <View style={[styles.container, { bottom: bottom + spacing.md }]} pointerEvents="none">
      {result && (
        <Animated.View
          // 결과가 바뀌면 새 토스트로 다시 등장시킨다.
          key={result.id}
          entering={FadeInDown}
          exiting={FadeOutDown}
          style={[styles.toast, isSuccess ? styles.success : styles.error]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <Icon
            name={isSuccess ? 'check' : 'alert'}
            color={isSuccess ? 'statusSuccess' : 'statusDanger'}
            size={size.claimToastIcon}
          />
          <View style={styles.texts}>
            <Typography variant="bodyMStrong" color={isSuccess ? 'textSuccess' : 'textDanger'}>
              {result.message}
            </Typography>
            {isSuccess && result.alias ? (
              <Typography variant="caption" color="textSecondary" numberOfLines={1}>
                {result.alias}
              </Typography>
            ) : null}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, shadow, spacing }) => ({
  container: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 10,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
    ...shadow.card,
  },
  success: { backgroundColor: colors.bgSuccessSoft, borderColor: colors.statusSuccess },
  error: { backgroundColor: colors.bgDangerSoft, borderColor: colors.borderDanger },
  texts: { flex: 1, gap: spacing['2xs'] },
}));
