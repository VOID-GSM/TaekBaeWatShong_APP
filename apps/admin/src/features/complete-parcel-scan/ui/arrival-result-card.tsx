import { formatInvoiceNumber } from '@taekbae/utils';
import { useEffect } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, View } from 'react-native';

import { Badge, makeStyles, ScanIllustration, Typography, useTheme } from '@/shared/ui';

import type { ArrivalScanResult } from '../model/arrival-scan';
import { HEADLINE_COLOR, type ResultView, toResultView } from './arrival-result-view';

export interface ArrivalResultCardProps {
  result: ArrivalScanResult | null;
  isPending: boolean;
}

function announcement(view: ResultView): string {
  return [view.badge, view.headline, view.zone].filter(Boolean).join(', ');
}

/**
 * 마지막 스캔 결과. 노트북·태블릿을 멀리서 봐도 알아보게 글자를 크게 쓰고, 결과마다 카드 색을 바꾼다.
 * 결과는 다음 스캔까지 남는다.
 */
export function ArrivalResultCard({ result, isPending }: ArrivalResultCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const view = result ? toResultView(result) : null;

  // Android 는 accessibilityLiveRegion 으로 읽지만 iOS 는 지원하지 않아 직접 알린다.
  // 결과는 매번 새 객체라 같은 문구가 연달아 와도 다시 읽는다.
  useEffect(() => {
    if (Platform.OS === 'ios' && result) {
      AccessibilityInfo.announceForAccessibility(announcement(toResultView(result)));
    }
  }, [result]);

  const pendingIndicator = isPending ? (
    <View style={styles.pending}>
      <ActivityIndicator color={colors.textBrand} />
      <Typography color="textSecondary">확인하고 있어요…</Typography>
    </View>
  ) : null;

  if (!view) {
    return (
      <View style={[styles.card, styles.idle]} accessibilityLiveRegion="polite">
        <ScanIllustration />
        {pendingIndicator ?? (
          <View style={styles.texts}>
            <Typography variant="sectionTitle" align="center">
              스캐너로 운송장 바코드를 찍어 주세요
            </Typography>
          </View>
        )}
      </View>
    );
  }

  return (
    <View
      testID="arrival-result"
      style={[styles.card, styles[view.tone]]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.header}>
        <Badge tone={view.tone} label={view.badge} style={styles.badge} />
        {pendingIndicator}
      </View>
      <Typography variant="displayL" color={HEADLINE_COLOR[view.tone]} numberOfLines={2}>
        {view.headline}
      </Typography>
      <Typography variant="bodyL" color="textSecondary" selectable>
        {formatInvoiceNumber(view.invoiceNumber)}
      </Typography>
      {view.zone !== undefined && (
        <Typography variant="headingH1" color="textSuccess">
          {view.zone}
        </Typography>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  card: {
    alignSelf: 'stretch',
    minHeight: size.arrivalResult,
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius['2xl'],
  },
  // 아래 입력·목록과 구분되게 옅은 회색 면 위에 둔다.
  idle: { alignItems: 'center', gap: spacing.xl, backgroundColor: colors.bgSubtle },
  texts: { gap: spacing.xs },
  success: { backgroundColor: colors.bgSuccessSoft },
  warning: { backgroundColor: colors.bgWarningSoft },
  danger: { backgroundColor: colors.bgDangerSoft },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  // 연한 결과 배경 위에서도 배지가 보이게 흰 바탕을 깐다.
  badge: { backgroundColor: colors.bgSurface },
  pending: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
