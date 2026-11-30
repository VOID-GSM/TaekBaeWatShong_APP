import type { Zone } from '@taekbae/types';
import { useState } from 'react';
import { View } from 'react-native';

import { type StoredParcel, StoredParcelRow } from '@/entities/parcel';
import { useAssignParcelZone, ZonePicker } from '@/features/assign-parcel-zone';
import { Button, Card, makeStyles, Typography } from '@/shared/ui';

export interface UnassignedParcelListProps {
  /** 미배정 택배. 현황을 아직 받지 못했으면 undefined. */
  parcels: StoredParcel[] | undefined;
  /** 제목에 보여 줄 미배정 수. 현황을 아직 받지 못했으면 undefined. */
  count: number | undefined;
  /** 배정에 성공했을 때. */
  onAssigned: (parcelId: number) => void;
}

/**
 * 관리자 홈의 구역 미배정 택배 목록과 구역 배정.
 * 시안 없음 — 디자인 미대조. 디자이너 확인 필요.
 */
export function UnassignedParcelList({ parcels, count, onAssigned }: UnassignedParcelListProps) {
  const styles = useStyles();
  const { assign, pendingParcelId, error: assignError } = useAssignParcelZone();

  const [pickingParcelId, setPickingParcelId] = useState<number | null>(null);
  const [pickedZone, setPickedZone] = useState<Zone | undefined>(undefined);
  const [failedParcelId, setFailedParcelId] = useState<number | null>(null);
  // 배정은 한 번에 하나만 — 겹치면 mutation 상태(처리 중·실패 문구)가 마지막 요청 것만 남아 다른 행에 잘못 붙는다.
  const isAnyAssigning = pendingParcelId !== null;

  const togglePicker = (parcelId: number) => {
    setPickedZone(undefined);
    setFailedParcelId(null);
    setPickingParcelId((current) => (current === parcelId ? null : parcelId));
  };

  const handleAssign = async (parcel: StoredParcel, zone: Zone) => {
    const request = assign(parcel.id, zone);
    // 이미 배정 중이라 막힌 호출 — 실패가 아니므로 진행 중인 배정의 표시를 건드리지 않는다.
    if (request === null) return;

    setPickedZone(zone);
    setFailedParcelId(null);
    const ok = await request;
    // 실패했을 때도 선택을 풀어, 그 구역으로 배정된 것처럼 보이지 않게 한다.
    setPickedZone(undefined);
    if (ok) {
      // 무효화된 목록이 다시 오면 서버 기준으로도 빠지지만, 그 전에 바로 숨긴다.
      onAssigned(parcel.id);
      setPickingParcelId(null);
    } else {
      setFailedParcelId(parcel.id);
    }
  };

  const renderRow = (parcel: StoredParcel) => {
    const isOpen = pickingParcelId === parcel.id;
    const isAssigning = pendingParcelId === parcel.id;
    const isBlocked = isAnyAssigning && !isAssigning;

    return (
      <Card key={parcel.id} rounded="lg" style={styles.card}>
        <StoredParcelRow
          parcel={parcel}
          right={
            <Button
              variant="soft"
              size="small"
              label={isOpen ? '닫기' : '구역 배정'}
              accessibilityLabel={`${parcel.alias} ${isOpen ? '구역 선택 닫기' : '구역 배정'}`}
              accessibilityState={{
                expanded: isOpen,
                disabled: isAssigning || isBlocked,
                busy: isAssigning,
              }}
              loading={isAssigning}
              disabled={isBlocked}
              onPress={() => togglePicker(parcel.id)}
              hitSlop={2}
              style={styles.rowButton}
            />
          }
        />
        {isOpen && (
          <View style={styles.picker}>
            <ZonePicker
              value={pickedZone}
              disabled={isAnyAssigning}
              accessibilityLabel={`${parcel.alias} 보관 구역`}
              onSelect={(zone) => void handleAssign(parcel, zone)}
            />
            {isAssigning && pickedZone !== undefined && (
              <Typography variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
                {pickedZone}구역으로 배정하는 중…
              </Typography>
            )}
            {!isAssigning && failedParcelId === parcel.id && assignError !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {assignError}
              </Typography>
            )}
          </View>
        )}
      </Card>
    );
  };

  return (
    <View style={styles.section}>
      <Typography variant="bodyMStrong" accessibilityRole="header">
        {count === undefined ? '구역 미배정 택배' : `구역 미배정 택배 ${count}개`}
      </Typography>
      {parcels === undefined ? (
        // 같은 쿼리라 보관 현황 자리에서 로딩·에러를 보여 준다. 여기서는 한 줄 안내만.
        <Typography color="textTertiary">보관 현황을 불러오면 함께 보여 줘요.</Typography>
      ) : parcels.length === 0 ? (
        <Card style={styles.empty}>
          <Typography color="textSecondary" align="center">
            구역을 배정할 택배가 없어요.
          </Typography>
        </Card>
      ) : (
        parcels.map(renderRow)
      )}
    </View>
  );
}

const useStyles = makeStyles(({ size, spacing }) => ({
  section: { gap: spacing.md },
  card: { gap: spacing.md },
  rowButton: { alignSelf: 'center', paddingHorizontal: spacing.lg },
  picker: { gap: spacing.sm },
  empty: { alignItems: 'center', justifyContent: 'center', minHeight: size.statusCard },
}));
