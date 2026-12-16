import { formatInvoiceNumber } from '@taekbae/utils';
import { View } from 'react-native';

import { Badge, makeStyles, Typography } from '@/shared/ui';

import { RECENT_LIMIT, type ScanCounts, type ScanRecord } from '../model/arrival-scan';
import { HEADLINE_COLOR, toResultView } from './arrival-result-view';

export interface ScanRecordListProps {
  items: readonly ScanRecord[];
  /** 전체 건수 — `items` 는 RECENT_LIMIT 건에서 잘리므로 제목의 건수는 이 값을 쓴다. */
  counts: ScanCounts;
}

const pad = (value: number) => String(value).padStart(2, '0');

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * 이번 화면의 스캔 기록 (최신순, 최대 RECENT_LIMIT 건). 실패도 배지를 달아 남긴다.
 * 건수가 작아 ScrollView 안에서 바로 그린다 — 가상화 리스트를 겹치지 않으려는 것.
 */
export function ScanRecordList({ items, counts }: ScanRecordListProps) {
  const styles = useStyles();
  const truncated = counts.success + counts.failed > items.length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Typography variant="sectionTitle" accessibilityRole="header">
          {`이번에 처리한 택배 ${counts.success}건`}
        </Typography>
        {counts.failed > 0 && (
          <Typography variant="bodyMStrong" color="textDanger">
            {`실패·확인 필요 ${counts.failed}건`}
          </Typography>
        )}
        {truncated && (
          <Typography variant="caption" color="textSecondary">
            {`아래 기록은 최근 ${RECENT_LIMIT}건만 보여요.`}
          </Typography>
        )}
      </View>
      {items.length === 0 ? (
        <Typography color="textSecondary" style={styles.empty}>
          아직 스캔한 택배가 없어요.
        </Typography>
      ) : (
        <View style={styles.list}>
          {items.map((item, index) => {
            const view = toResultView(item);
            const time = formatTime(item.scannedAt);
            const invoice = formatInvoiceNumber(view.invoiceNumber);
            const failed = view.zone === undefined;
            const label = failed
              ? `${view.badge}, ${view.headline}, 운송장 ${invoice}, ${time}`
              : `${view.headline}, 운송장 ${invoice}, ${view.zone}, ${time} 처리`;
            return (
              <View
                key={item.id}
                style={[styles.row, index > 0 && styles.divider]}
                accessible
                accessibilityLabel={label}
              >
                <View style={styles.main}>
                  <Typography
                    variant="bodyMStrong"
                    color={HEADLINE_COLOR[view.tone]}
                    numberOfLines={1}
                  >
                    {view.headline}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" numberOfLines={1}>
                    {invoice}
                  </Typography>
                </View>
                {failed ? (
                  <Badge tone={view.tone} label={view.badge} />
                ) : (
                  <Typography color="textBrand">{view.zone}</Typography>
                )}
                <Typography variant="caption" color="textSecondary" style={styles.time}>
                  {time}
                </Typography>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, spacing }) => ({
  container: {
    alignSelf: 'stretch',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
  header: { gap: spacing.xs },
  empty: { paddingVertical: spacing.sm },
  list: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.borderDefault },
  main: { flex: 1, gap: spacing.xs },
  time: { minWidth: spacing['4xl'], textAlign: 'right' },
}));
