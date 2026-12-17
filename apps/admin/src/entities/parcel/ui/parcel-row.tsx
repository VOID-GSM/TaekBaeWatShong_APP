import { formatInvoiceNumber } from '@taekbae/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Card, makeStyles, Typography } from '@/shared/ui';

export interface ParcelRowProps {
  invoiceNumber: string;
  /** 예: `박서연 · 도착 07.04 14:20` */
  meta: string;
  /** 행 오른쪽 자리 (지난 시간·구역 칩·배지). */
  right: ReactNode;
  /** 행 아래에 펼쳐지는 자리. 구역 배정처럼 사용자 행동은 바깥 계층이 넣는다. */
  footer?: ReactNode;
}

/** 관리자 홈 택배 한 줄 (Figma `ParcelRow`). */
export function ParcelRow({ invoiceNumber, meta, right, footer }: ParcelRowProps) {
  const styles = useStyles();

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.info}>
          <Typography variant="headingH2" numberOfLines={1}>
            {formatInvoiceNumber(invoiceNumber)}
          </Typography>
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {meta}
          </Typography>
        </View>
        {right}
      </View>
      {footer}
    </Card>
  );
}

const useStyles = makeStyles(({ size, spacing }) => ({
  card: { justifyContent: 'center', gap: spacing.md, minHeight: size.parcelRow },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, gap: spacing['2xs'] },
}));
