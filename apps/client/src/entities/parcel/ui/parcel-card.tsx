import { Pressable, View } from 'react-native';

import { Button, Card, Icon, makeStyles, Typography, useTheme } from '@/shared/ui';

import type { Parcel } from '../model/parcel';
import { ParcelStatusBadge } from './parcel-status-badge';

export interface ParcelCardProps {
  parcel: Parcel;
  onRetrieve?: () => void;
  onReportLost?: () => void;
  /** 대리 수령인을 지정·변경하러 간다. 수령한 택배에는 보여 주지 않는다. */
  onManageDelegate?: () => void;
  /** 알림을 눌러 들어온 택배. 테두리로 눈에 띄게 한다. */
  highlighted?: boolean;
}

/** 내 택배 한 건. 왼쪽 상태 타일 · 이름/운송장 · 상태 배지, 보관 중이면 경과 시간과 회수·분실 신고 버튼. */
export function ParcelCard({
  parcel,
  onRetrieve,
  onReportLost,
  onManageDelegate,
  highlighted = false,
}: ParcelCardProps) {
  const styles = useStyles();
  const { size } = useTheme();
  const isOverdue = parcel.status === 'overdue';
  const isStored = parcel.status === 'arrived' || isOverdue;
  const delegateLabel =
    parcel.delegateName !== undefined ? `대리 수령인 ${parcel.delegateName}` : '대리 수령인 지정';

  return (
    <Card style={[styles.card, highlighted && styles.highlighted]}>
      <View style={styles.header}>
        <View
          style={[
            styles.tile,
            isStored ? (isOverdue ? styles.tileDanger : styles.tileBrand) : styles.tileMuted,
          ]}
        >
          <Icon
            name={isStored ? 'package' : parcel.status === 'claimed' ? 'check' : 'truck'}
            color={isStored ? (isOverdue ? 'statusDanger' : 'iconBrand') : 'iconDefault'}
            size={size.iconM}
          />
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

      {onManageDelegate && parcel.status !== 'claimed' && (
        <Pressable
          accessibilityRole="link"
          // 카드마다 문구가 같아서, 링크만 골라 탐색해도 어느 택배인지 알 수 있게 한다.
          accessibilityLabel={`${parcel.name}, ${delegateLabel}`}
          accessibilityHint={
            parcel.delegateName !== undefined ? '대리 수령인을 바꾸거나 해제해요' : undefined
          }
          onPress={onManageDelegate}
          hitSlop={10}
          style={({ pressed }) => [styles.delegate, pressed && styles.pressed]}
        >
          <Typography color="textSecondary" numberOfLines={1} style={styles.delegateLabel}>
            {delegateLabel}
          </Typography>
          <Icon name="chevronRight" color="iconDefault" size={size.iconS} />
        </Pressable>
      )}
    </Card>
  );
}

const useStyles = makeStyles(
  ({ borderWidth, colors, opacity, radius, size, spacing, typography }) => ({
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
    delegate: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
    },
    delegateLabel: { flexShrink: 1 },
    pressed: { opacity: opacity.pressed },
    flex: { flex: 1 },
  }),
);
