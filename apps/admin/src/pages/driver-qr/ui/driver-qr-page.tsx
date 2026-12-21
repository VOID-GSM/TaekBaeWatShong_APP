import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';

import { ScanDriverQrPanel } from '@/features/scan-driver-qr';
import { useBottomScrollInset } from '@/shared/hooks';
import { GlassScreen, makeStyles, TopBar, useGlassHeader } from '@/shared/ui';

/**
 * 관리자 QR 탭 (시안 A12). QR 인식만 한다.
 * QR 발급은 학생 앱의 회수 탭으로 옮겨 가(학생이 계정마다 하나씩 발급) 이 탭의 'QR 생성'(A11)은 없앴다.
 */
export function DriverQrPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  // 탭 화면은 다른 탭으로 가도 언마운트되지 않는다 — 보이지 않을 때는 카메라를 끈다.
  const [isFocused, setIsFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  return (
    <GlassScreen style={styles.screen} glass={glass} header={<TopBar variant="title" title="QR" />}>
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <ScanDriverQrPanel active={isFocused} />
      </ScrollView>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
}));
