import { formatInvoiceNumber } from '@taekbae/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Badge, makeStyles, Typography } from '@/shared/ui';

import type { StoredParcel } from '../model/parcel-overview';

export interface StoredParcelRowProps {
  parcel: StoredParcel;
  /** 행 오른쪽 자리. 구역 배정 버튼처럼 사용자 행동은 바깥 계층이 넣는다. */
  right?: ReactNode;
}

/**
 * 보관 중인 택배 한 줄 — 별칭 · 주인 · 운송장 · 도착 시각 · 방치 시간.
 * 시안 없음 — 디자인 미대조. 분실 신고 카드(`LostReportCard`)의 글자 위계를 따랐다.
 */
export function StoredParcelRow({ parcel, right }: StoredParcelRowProps) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Typography variant="bodyMStrong" numberOfLines={1} style={styles.shrink}>
            {parcel.alias}
          </Typography>
          {parcel.isOverdue && (
            <Badge label={parcel.overdueFor ? `방치 ${parcel.overdueFor}` : '방치'} tone="danger" />
          )}
        </View>
        <Typography variant="caption" color="textSecondary" numberOfLines={1}>
          {parcel.ownerName} · {formatInvoiceNumber(parcel.invoiceNumber)}
        </Typography>
        <Typography variant="micro" color="textTertiary">
          {parcel.arrivedAt ? `도착 ${parcel.arrivedAt}` : '도착 시각 없음'}
        </Typography>
      </View>
      {right}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shrink: { flexShrink: 1 },
}));
