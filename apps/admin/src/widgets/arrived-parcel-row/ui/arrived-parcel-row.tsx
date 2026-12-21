import { View } from 'react-native';

import { ArrivedElapsed, ParcelRow, type StoredParcel } from '@/entities/parcel';
import { Badge, makeStyles } from '@/shared/ui';

export interface ArrivedParcelRowProps {
  parcel: StoredParcel;
}

/** 도착한 택배 한 줄 (Figma `ParcelRow` · Arrived). 보관 구역이 있으면 구역 칩을 보여 준다. */
export function ArrivedParcelRow({ parcel }: ArrivedParcelRowProps) {
  const styles = useStyles();

  return (
    <ParcelRow
      invoiceNumber={parcel.invoiceNumber}
      meta={`${parcel.ownerName} · ${parcel.arrivedAt ? `도착 ${parcel.arrivedAt}` : '도착 시각 없음'}`}
      right={
        <View style={styles.right}>
          {parcel.deviceArrivedAt !== null && (
            <ArrivedElapsed since={parcel.deviceArrivedAt} isOverdue={parcel.isOverdue} />
          )}
          {parcel.zone !== null && <Badge size="s" label={`${parcel.zone}구역`} />}
        </View>
      }
    />
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  right: { alignItems: 'flex-end', gap: spacing.xs },
}));
