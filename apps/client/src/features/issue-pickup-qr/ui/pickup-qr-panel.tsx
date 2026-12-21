import { ActivityIndicator, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { qrXml } from '@/shared/assets/qr';
import { Button, makeStyles, Typography, useTheme } from '@/shared/ui';

import { type PickupQrOwner, usePickupQr } from '../model/use-pickup-qr';
import { PickupQrCard } from './pickup-qr-card';

export type PickupQrPanelProps = PickupQrOwner;

/** 회수 탭 위쪽. 내 수령 QR 을 보여 주고, 아직 없으면 발급 버튼을 둔다. */
export function PickupQrPanel(props: PickupQrPanelProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { qr, isLoading, issue, isIssuing, error } = usePickupQr(props);

  if (isLoading) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator color={colors.iconBrand} accessibilityLabel="QR 불러오는 중" />
      </View>
    );
  }

  if (qr) return <PickupQrCard name={props.name} qrImageUrl={qr.qrImageUrl} />;

  return (
    <View style={styles.container}>
      <View style={styles.placeholder}>
        <SvgXml xml={qrXml} width={48} height={48} color={colors.textTertiary} />
        <Typography color="textSecondary" align="center">
          {'택배를 찾아가려면 내 QR이 필요해요\n계정마다 하나만 발급돼요'}
        </Typography>
      </View>
      {error !== null && (
        <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
          {error.message || 'QR을 발급하지 못했어요. 잠시 후 다시 시도해 주세요.'}
        </Typography>
      )}
      <Button
        variant="brand"
        label="내 QR 발급받기"
        loading={isIssuing}
        onPress={() => void issue()}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, size, spacing }) => ({
  container: { alignSelf: 'stretch', gap: spacing.lg },
  // 발급 전 자리. 발급 후 카드와 높이를 비슷하게 맞춰 아래 목록이 크게 움직이지 않게 한다.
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
