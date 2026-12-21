import { Image, Modal, Pressable, useWindowDimensions, View } from 'react-native';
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
  const { width, height } = useWindowDimensions();
  // 가로·세로 중 짧은 쪽에 맞춰 양옆 여백만 남기고 키운다.
  const qrSize = Math.min(width, height) - spacing.xl * 2;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <Pressable
        style={[
          styles.screen,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="QR 크게 보기 닫기"
        accessibilityHint="화면 어디를 눌러도 닫혀요"
      >
        <View style={styles.center}>
          <Image
            source={{ uri: qrImageUrl }}
            style={{ width: qrSize, height: qrSize }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  close: { alignSelf: 'stretch' },
}));
