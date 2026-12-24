import { formatInvoiceNumber } from '@taekbae/utils';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Card, makeStyles, Typography } from '@/shared/ui';

import type { Parcel } from '../model/parcel';
import { ParcelStatusBadge } from './parcel-status-badge';

export interface DelegatedParcelCardProps {
  parcel: Parcel;
  /** 카드 맨 아래 버튼 자리. 거절 같은 사용자 행동은 바깥 계층이 넣는다. */
  action?: ReactNode;
}

/** 부탁받은 택배 한 건 — 누구의 어떤 택배인지와 도착 여부. 시안 없음 — 디자인 미대조. */
export function DelegatedParcelCard({ parcel, action }: DelegatedParcelCardProps) {
  const styles = useStyles();
  const isStored = parcel.status === 'arrived' || parcel.status === 'overdue';

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.texts}>
          {parcel.ownerName !== undefined && (
            <Typography variant="caption" color="textBrand">
              {parcel.ownerName}님의 택배
            </Typography>
          )}
          <Typography variant="sectionTitle" numberOfLines={1}>
            {parcel.name}
          </Typography>
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {parcel.carrier} · {formatInvoiceNumber(parcel.trackingNumber)}
          </Typography>
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {isStored
              ? parcel.arrivedAt
                ? `${parcel.arrivedAt}에 도착했어요`
                : '도착했어요'
              : '아직 도착하지 않았어요'}
          </Typography>
        </View>
        <ParcelStatusBadge status={parcel.status} />
      </View>
      {action}
    </Card>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  card: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, gap: spacing['2xs'] },
}));
