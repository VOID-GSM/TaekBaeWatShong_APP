import { Image, View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

export interface PickupQrCardProps {
  name: string;
  /** 서버가 내려준 PNG data URL */
  qrImageUrl: string;
}

/** 내 수령 QR 카드. 시안 없음 — admin 기사 QR 카드(Figma `QR card`)와 같은 모양으로 맞췄다. */
export function PickupQrCard({ name, qrImageUrl }: PickupQrCardProps) {
  const styles = useStyles();

  return (
    <View style={styles.card}>
      <Image
        source={{ uri: qrImageUrl }}
        style={styles.qr}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel={`${name}님의 택배 수령 QR 코드`}
      />
      <View style={styles.texts}>
        <Typography variant="headingH1" align="center">
          {name}
        </Typography>
        <Typography variant="caption" color="textSecondary" align="center">
          택배함 스캐너에 이 QR을 보여 주세요
        </Typography>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, size, spacing }) => ({
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing['2xl'],
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
  qr: { width: size.qrCode, height: size.qrCode, backgroundColor: colors.bgSurface },
  texts: { alignSelf: 'stretch', gap: spacing['2xs'] },
}));
