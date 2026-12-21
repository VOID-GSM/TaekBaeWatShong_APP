import { useState } from 'react';
import { Image, type LayoutChangeEvent, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, makeStyles, Typography, useTheme } from '@/shared/ui';

export interface PickupQrZoomProps {
  visible: boolean;
  name: string;
  /** 서버가 내려준 PNG data URL */
  qrImageUrl: string;
  /** 화면을 누르거나 닫기·뒤로가기로 닫을 때 */
  onClose: () => void;
}

/**
 * 내 수령 QR 을 화면 가득 크게 보여 준다 — 스캐너가 멀리서도 읽기 쉽게. 시안 없음 — 디자인 미대조.
 * 스캔이 잘 되도록 흰 배경에 QR 만 크게 두고, 화면 어디를 눌러도 닫힌다.
 * 화면 밝기 올리기는 expo-brightness(네이티브 모듈)가 필요해 새 빌드 때 검토한다.
 */
export function PickupQrZoom({ visible, name, qrImageUrl, onClose }: PickupQrZoomProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  // QR 자리는 이름·안내·닫기 버튼을 뺀 나머지 공간이다. 그 자리를 재서 짧은 변에 맞춘다 —
  // 가로 화면에서도 QR 이 문구·버튼과 겹치거나 잘리지 않는다.
  const [qrSize, setQrSize] = useState(0);
  const onQrAreaLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setQrSize(Math.floor(Math.min(width, height)));
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      {/* 화면 아무 곳 탭으로 닫는 배경은 접근성 요소에서 뺀다 — 버튼으로 두면 VoiceOver 가 안의 문구·닫기 버튼에
          따로 가지 못한다. 스크린 리더는 닫기 버튼이나 escape 제스처(onAccessibilityEscape)로 닫는다. */}
      <Pressable
        testID="pickup-qr-zoom-backdrop"
        accessible={false}
        onAccessibilityEscape={onClose}
        style={[
          styles.screen,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        onPress={onClose}
      >
        <View style={styles.center}>
          <View testID="pickup-qr-zoom-area" style={styles.qrArea} onLayout={onQrAreaLayout}>
            {qrSize > 0 && (
              <Image
                testID="pickup-qr-zoom-image"
                source={{ uri: qrImageUrl }}
                style={{ width: qrSize, height: qrSize }}
                resizeMode="contain"
                accessibilityRole="image"
                accessibilityLabel={`${name}님의 택배 수령 QR 코드`}
                accessibilityIgnoresInvertColors
              />
            )}
          </View>
          <Typography variant="headingH1" align="center">
            {name}
          </Typography>
          <Typography color="textSecondary" align="center">
            택배함 스캐너에 이 QR을 보여 주세요
          </Typography>
        </View>
        <Button variant="neutral" label="닫기" onPress={onClose} style={styles.close} />
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  // QR 인식률을 위해 테마와 관계없이 흰 배경(bgSurface)을 쓴다.
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bgSurface,
  },
  center: { flex: 1, alignSelf: 'stretch', alignItems: 'center', gap: spacing.md },
  qrArea: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  close: { alignSelf: 'stretch' },
}));
