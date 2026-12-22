import { View } from 'react-native';

import { Button, Card, Icon, makeStyles, Typography, useTheme } from '@/shared/ui';

import type { Parcel } from '../model/parcel';
import { ParcelStatusBadge } from './parcel-status-badge';

export interface ParcelCardProps {
  parcel: Parcel;
  onRetrieve?: () => void;
  onReportLost?: () => void;
  /** 알림을 눌러 들어온 택배. 테두리로 눈에 띄게 한다. */
  highlighted?: boolean;
}

/** 내 택배 한 건. 왼쪽 구역 타일 · 이름/운송장 · 상태 배지, 보관 중이면 경과 시간과 회수·분실 신고 버튼. */
export function ParcelCard({
  parcel,
  onRetrieve,
  onReportLost,
  highlighted = false,
}: ParcelCardProps) {
  const styles = useStyles();
  const { size } = useTheme();
  const isOverdue = parcel.status === 'overdue';
  const isStored = parcel.status === 'arrived' || isOverdue;

  return (
    <Card style={[styles.card, highlighted && styles.highlighted]}>
      <View style={styles.header}>
        <View
          style={[
            styles.tile,
            isStored ? (isOverdue ? styles.tileDanger : styles.tileBrand) : styles.tileMuted,
          ]}
          accessible={isStored}
          accessibilityLabel={isStored ? `보관 구역 ${parcel.zone ?? '-'}구역` : undefined}
        >
          {isStored ? (
            <>
              <Typography
                variant="headingH1"
                color={isOverdue ? 'textDanger' : 'textBrand'}
                numberOfLines={1}
              >
                {parcel.zone ?? '-'}
              </Typography>
              <Typography variant="caption" color={isOverdue ? 'textDanger' : 'textBrand'}>
                구역
              </Typography>
            </>
          ) : (
            <Icon
              name={parcel.status === 'claimed' ? 'check' : 'truck'}
              color="iconDefault"
              size={size.iconM}
            />
          )}
        </View>

        <View style={styles.titleCol}>
          <Typography variant="bodyL" style={styles.name} numberOfLines={1}>
            {parcel.name}
          </Typography>
          <Typography variant="caption" color="textSecondary" numberOfLines={1}>
            {parcel.carrier} · {parcel.trackingNumber}
          </Typography>
          {!isStored && (
            <Typography variant="caption" color="textSecondary" numberOfLines={1}>
              {parcel.status === 'inTransit'
                ? '도착하면 바로 알려드릴게요'
                : parcel.claimedAt
                  ? `${parcel.claimedAt}에 수령했어요`
                  : '수령을 완료했어요'}
            </Typography>
          )}
        </View>
        <ParcelStatusBadge status={parcel.status} />
      </View>

      {isStored && (
        <>
          <View style={styles.elapsed}>
            <Typography color="textSecondary" style={styles.flex} numberOfLines={1}>
              {parcel.arrivedAt ? `도착 ${parcel.arrivedAt}` : '도착'}
            </Typography>
            <Typography variant="bodyMStrong" color={isOverdue ? 'textDanger' : 'textPrimary'}>
              {parcel.timeLabel ? `${parcel.timeLabel} 경과` : '-'}
            </Typography>
          </View>
          <View style={styles.actions}>
            <Button
              label="회수하기"
              variant="brand"
              size="m"
              style={styles.flex}
              onPress={onRetrieve}
            />
            <Button
              label="분실 신고"
              variant="neutral"
              size="m"
              style={styles.flex}
              onPress={onReportLost}
            />
          </View>
        </>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, radius, size, spacing, typography }) => ({
  card: { gap: spacing.lg },
  highlighted: { borderWidth: borderWidth.thick, borderColor: colors.borderFocus },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tile: {
    width: size.parcelTile,
    height: size.parcelTile,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  tileBrand: { backgroundColor: colors.bgBrandSoft },
  tileDanger: { backgroundColor: colors.bgDangerSoft },
  tileMuted: { backgroundColor: colors.bgNeutralSoft },
  titleCol: { flex: 1, gap: spacing['2xs'] },
  name: { fontFamily: typography.bodyMStrong.fontFamily },
  elapsed: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
