import { type BarcodeType, CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';

import { Badge, Button, makeStyles, Typography } from '@/shared/ui';

export interface InvoiceScanViewfinderProps {
  /** 카메라를 켤 때. 화면이 보일 때만 true — 탭 화면은 언마운트되지 않으므로 꺼지면 카메라를 내려 놓는다. */
  active: boolean;
  /** 카메라가 읽은 바코드 값. 같은 값이 초당 여러 번 온다. */
  onScan: (data: string) => void;
  /** 요청 중일 때 배지 문구 (예: '택배 확인 중…') */
  busyLabel?: string | null;
  /** 확인 카드가 떠 있어 스캔을 잠시 받지 않을 때. 안내 문구만 바뀐다. */
  paused?: boolean;
}

/**
 * 택배사 운송장에 쓰이는 1차원 바코드.
 * - `itf14`: 숫자 운송장을 ITF(Interleaved 2 of 5)로 찍는 택배사가 있어 받는다. iOS·Android 모두 14자리 고정이 아닌
 *   ITF 전체를 읽는다. 외박스의 ITF-14 상품 코드가 함께 읽혀도 '내 택배 목록에 있는지' 조회에서 걸러진다.
 * - 상자에 붙은 상품 바코드(EAN·UPC)는 운송장에 쓰이지 않고 자릿수가 겹쳐 잘못 조회되므로 받지 않는다.
 */
const INVOICE_BARCODE_TYPES: BarcodeType[] = ['code128', 'code39', 'code93', 'codabar', 'itf14'];

/**
 * iOS 는 일반(광각) 렌즈를 직접 고른다.
 * expo-camera 58.0.12 는 접사가 되는 아이폰에서 기본으로 멀티 렌즈 카메라를 쓰고 배율을 일반 렌즈(1x)에 맞추는데,
 * 세션을 시작하며 화질 프리셋을 바꿀 때 배율이 초광각(0.5x)으로 되돌아가 화면이 넓게 보인다.
 * 운송장 바코드는 일반 렌즈 최소 초점 거리(약 15~20cm)에서도 충분히 읽힌다. Android 에는 영향이 없다.
 */
const IOS_LENS = 'AVCaptureDeviceTypeBuiltInWideAngleCamera';

/** 운송장 바코드 인식 카메라. 권한이 없으면 같은 자리에 권한 안내를 보여 준다. */
export function InvoiceScanViewfinder({
  active,
  onScan,
  busyLabel,
  paused = false,
}: InvoiceScanViewfinderProps) {
  const styles = useStyles();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const requestedRef = useRef(false);
  const granted = permission?.granted === true;
  const canAskAgain = permission?.canAskAgain !== false;
  const guide = paused
    ? '아래 택배를 처리하면 다음 택배를 스캔해요'
    : '운송장 바코드를 사각형 안에 맞춰주세요';

  // 탭을 열면 바로 카메라가 뜨도록, 처음 한 번은 버튼을 누르지 않아도 권한을 요청한다.
  useEffect(() => {
    if (!active || permission === null || granted || !canAskAgain || requestedRef.current) return;
    requestedRef.current = true;
    void requestPermission();
  }, [active, permission, granted, canAskAgain, requestPermission]);

  // 훅은 마운트할 때만 권한을 읽는데 탭 화면은 언마운트되지 않는다.
  // '설정 열기'로 권한을 허용하고 돌아오면 다시 읽는다 — Android 는 허용할 때 앱을 다시 띄우지 않는다.
  useEffect(() => {
    if (granted) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => subscription.remove();
  }, [granted, getPermission]);

  return (
    <View
      style={styles.box}
      testID="invoice-scan-viewfinder"
      accessible={granted}
      accessibilityLabel={
        granted
          ? `운송장 바코드 스캔 카메라. ${guide}${busyLabel ? ` ${busyLabel}` : ''}`
          : undefined
      }
      accessibilityState={{ busy: Boolean(busyLabel) }}
    >
      {granted && active && (
        <CameraView
          testID="invoice-camera"
          style={StyleSheet.absoluteFill}
          facing="back"
          selectedLens={Platform.OS === 'ios' ? IOS_LENS : undefined}
          barcodeScannerSettings={{ barcodeTypes: INVOICE_BARCODE_TYPES }}
          onBarcodeScanned={({ data }) => onScan(data)}
        />
      )}

      {granted ? (
        <>
          <View style={styles.frame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
          </View>
          <Typography variant="bodyMStrong" color="textOnDark" align="center">
            {guide}
          </Typography>
          <View style={styles.badge}>
            {busyLabel ? (
              <Badge size="s" tone="brand" label={busyLabel} />
            ) : (
              <Typography variant="caption" color="textOnDarkMuted" align="center">
                {'스캔한 택배는 ‘가져간 택배’로 바뀌고 관리자에게 알림이 가요'}
              </Typography>
            )}
          </View>
        </>
      ) : (
        <View style={styles.permission}>
          <Typography variant="bodyMStrong" color="textOnDark" align="center">
            {permission === null ? '카메라를 준비하고 있어요' : '카메라 권한이 필요해요'}
          </Typography>
          {permission !== null && (
            <>
              <Typography variant="caption" color="textOnDarkMuted" align="center">
                {canAskAgain
                  ? '택배 운송장 바코드를 찍으려면 카메라를 허용해 주세요.'
                  : '설정에서 카메라 권한을 허용해 주세요.'}
              </Typography>
              <Button
                size="m"
                // 먹색 뷰파인더 위라 dark 버튼은 묻힌다.
                variant="brand"
                label={canAskAgain ? '카메라 허용' : '설정 열기'}
                onPress={() => void (canAskAgain ? requestPermission() : Linking.openSettings())}
                style={styles.permissionButton}
              />
            </>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, size, spacing }) => ({
  box: {
    alignSelf: 'stretch',
    height: size.scanViewfinder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius['2xl'],
    backgroundColor: colors.bgScanner,
    overflow: 'hidden',
  },
  frame: {
    width: size.scanFrameWidth,
    maxWidth: '100%',
    height: size.scanFrameHeight,
  },
  corner: {
    position: 'absolute',
    width: size.scanCorner,
    height: size.scanCorner,
    borderColor: colors.borderScanFrame,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: borderWidth.scanCorner,
    borderLeftWidth: borderWidth.scanCorner,
    borderTopLeftRadius: radius.sm,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: borderWidth.scanCorner,
    borderRightWidth: borderWidth.scanCorner,
    borderTopRightRadius: radius.sm,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: borderWidth.scanCorner,
    borderLeftWidth: borderWidth.scanCorner,
    borderBottomLeftRadius: radius.sm,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: borderWidth.scanCorner,
    borderRightWidth: borderWidth.scanCorner,
    borderBottomRightRadius: radius.sm,
  },
  badge: { alignItems: 'center' },
  permission: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  permissionButton: { alignSelf: 'center', marginTop: spacing.sm },
}));
