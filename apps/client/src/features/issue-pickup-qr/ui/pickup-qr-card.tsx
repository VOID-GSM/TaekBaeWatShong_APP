import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { makeStyles, Typography } from '@/shared/ui';

import { PickupQrZoom } from './pickup-qr-zoom';

export interface PickupQrCardProps {
  name: string;
  /** 서버가 내려준 PNG data URL */
  qrImageUrl: string;
}

/** 내 수령 QR 카드. 누르면 QR 을 화면 가득 크게 보여 준다. 시안 없음 — admin 기사 QR 카드(Figma `QR card`)와 같은 모양으로 맞췄다. */
export function PickupQrCard({ name, qrImageUrl }: PickupQrCardProps) {
  const styles = useStyles();
  const [isZoomed, setIsZoomed] = useState(false);

  // 모달은 카드(버튼) 밖 형제로 둔다 — 버튼 안에 두면 스크린 리더가 모달 내용까지 카드 하나로 묶는다.
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={() => setIsZoomed(true)}
        accessibilityRole="button"
        accessibilityLabel={`${name}님의 택배 수령 QR 코드`}
        accessibilityHint="QR 크게 보기 — 화면 가득 크게 보여 줘요"
      >
        <Image
          testID="pickup-qr-image"
          source={{ uri: qrImageUrl }}
          style={styles.qr}
          resizeMode="contain"
        />
        <View style={styles.texts}>
          <Typography variant="headingH1" align="center">
            {name}
          </Typography>
          <Typography variant="caption" color="textSecondary" align="center">
            택배함 스캐너에 이 QR을 보여 주세요
          </Typography>
          <Typography variant="caption" color="textTertiary" align="center">
            QR을 누르면 크게 볼 수 있어요
          </Typography>
        </View>
      </Pressable>
      <PickupQrZoom
        visible={isZoomed}
        name={name}
        qrImageUrl={qrImageUrl}
        onClose={() => setIsZoomed(false)}
      />
    </>
  );
}

const useStyles = makeStyles(({ colors, opacity, radius, shadow, size, spacing }) => ({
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
  pressed: { opacity: opacity.pressed },
}));
