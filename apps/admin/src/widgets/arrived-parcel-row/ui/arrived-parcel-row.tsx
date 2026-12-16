import { Pressable, View } from 'react-native';

import { ArrivedElapsed, ParcelRow, type StoredParcel } from '@/entities/parcel';
import { type UseZoneAssignmentResult, ZonePicker } from '@/features/assign-parcel-zone';
import { Badge, makeStyles, Typography } from '@/shared/ui';

export interface ArrivedParcelRowProps {
  parcel: StoredParcel;
  /** 보관 구역. 미배정이면 null 이고 구역을 배정할 수 있다. */
  zone: string | null;
  assignment: UseZoneAssignmentResult;
}

/**
 * 도착한 택배 한 줄 (Figma `ParcelRow` · Arrived).
 * 구역이 없는 택배는 시안에 없어, 구역 칩 자리에 "구역 배정" 칩을 두고 누르면 행 아래에 구역 선택을 펼친다.
 */
export function ArrivedParcelRow({ parcel, zone, assignment }: ArrivedParcelRowProps) {
  const styles = useStyles();
  const isOpen = zone === null && assignment.openParcelId === parcel.id;
  const isAssigning = assignment.pendingParcelId === parcel.id;
  const isAnyAssigning = assignment.pendingParcelId !== null;

  return (
    <ParcelRow
      invoiceNumber={parcel.invoiceNumber}
      meta={`${parcel.ownerName} · ${parcel.arrivedAt ? `도착 ${parcel.arrivedAt}` : '도착 시각 없음'}`}
      right={
        <View style={styles.right}>
          {parcel.deviceArrivedAt !== null && (
            <ArrivedElapsed since={parcel.deviceArrivedAt} isOverdue={parcel.isOverdue} />
          )}
          {zone !== null ? (
            <Badge size="s" label={`${zone}구역`} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${parcel.ownerName} ${parcel.invoiceNumber} ${isOpen ? '구역 선택 닫기' : '구역 배정'}`}
              accessibilityState={{
                expanded: isOpen,
                disabled: isAnyAssigning,
                busy: isAssigning,
              }}
              disabled={isAnyAssigning}
              onPress={() => assignment.toggle(parcel.id)}
              hitSlop={{ top: 10, bottom: 14, left: 16, right: 16 }}
              style={({ pressed }) => [
                pressed && styles.pressed,
                isAnyAssigning && !isAssigning && styles.disabled,
              ]}
            >
              <Badge size="s" tone="danger" label={isOpen ? '닫기' : '구역 배정'} />
            </Pressable>
          )}
        </View>
      }
      footer={
        isOpen && (
          <View style={styles.picker}>
            <ZonePicker
              value={assignment.pickedZone}
              disabled={isAnyAssigning}
              accessibilityLabel={`${parcel.ownerName} ${parcel.invoiceNumber} 보관 구역`}
              onSelect={(picked) => void assignment.select(parcel.id, picked)}
            />
            {isAssigning && assignment.pickedZone !== undefined && (
              <Typography variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
                {assignment.pickedZone}구역으로 배정하는 중…
              </Typography>
            )}
            {!isAssigning && assignment.error !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {assignment.error}
              </Typography>
            )}
          </View>
        )
      }
    />
  );
}

const useStyles = makeStyles(({ opacity, spacing }) => ({
  right: { alignItems: 'flex-end', gap: spacing.xs },
  picker: { gap: spacing.sm },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
}));
