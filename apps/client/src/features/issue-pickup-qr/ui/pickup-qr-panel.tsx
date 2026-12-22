import { ActivityIndicator, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { qrXml } from '@/shared/assets/qr';
import { Button, makeStyles, Typography, useTheme } from '@/shared/ui';

import { usePickupQr, type UsePickupQrOptions } from '../model/use-pickup-qr';
import { PickupQrCard } from './pickup-qr-card';

export interface PickupQrPanelProps extends UsePickupQrOptions {
  /** QR 아래에 보여 줄 이름 */
  name: string;
}

const ISSUE_FAILED = 'QR을 받지 못했어요. 잠시 후 다시 시도해 주세요.';

/**
 * 회수 탭 위쪽. 내 수령 QR 을 자동으로 받아 보여 주고, 만료 전과 회수 뒤에 새 QR 로 바꾼다.
 * 시안 없음 — 자동 갱신 안내·"QR 새로 받기"·실패 상태는 디자이너 확인 필요.
 */
export function PickupQrPanel({ name, ...options }: PickupQrPanelProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { qr, isFetching, error, refresh } = usePickupQr(options);

  const errorMessage = error !== null && (
    <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
      {error.message || ISSUE_FAILED}
    </Typography>
  );

  if (qr) {
    return (
      <View style={styles.container}>
        <PickupQrCard name={name} qrImageUrl={qr.qrImageUrl} />
        {errorMessage}
        <View style={styles.footer}>
          <Typography variant="caption" color="textTertiary" align="center">
            QR은 몇 분마다, 그리고 택배함에서 찍은 뒤에 새로 바뀌어요
          </Typography>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isFetching, busy: isFetching }}
            disabled={isFetching}
            onPress={refresh}
            hitSlop={12}
          >
            <Typography variant="bodyMStrong" color={isFetching ? 'textTertiary' : 'textBrand'}>
              QR 새로 받기
            </Typography>
          </Pressable>
        </View>
      </View>
    );
  }

  if (error !== null) {
    return (
      <View style={styles.container}>
        <View style={styles.placeholder}>
          <SvgXml xml={qrXml} width={48} height={48} color={colors.textTertiary} />
          {errorMessage}
        </View>
        <Button variant="brand" label="QR 다시 받기" loading={isFetching} onPress={refresh} />
      </View>
    );
  }

  return (
    <View style={styles.placeholder}>
      <ActivityIndicator color={colors.iconBrand} accessibilityLabel="QR 받는 중" />
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, size, spacing }) => ({
  container: { alignSelf: 'stretch', gap: spacing.lg },
  footer: { alignItems: 'center', gap: spacing.sm },
  // 받기 전·실패 자리. QR 카드와 높이를 비슷하게 맞춰 아래 목록이 크게 움직이지 않게 한다.
  placeholder: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    minHeight: size.qrCode + spacing['2xl'] * 2,
    padding: spacing['2xl'],
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
}));
