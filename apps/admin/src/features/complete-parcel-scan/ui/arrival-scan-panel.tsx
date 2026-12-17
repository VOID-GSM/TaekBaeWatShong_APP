import { useWindowDimensions, View } from 'react-native';

import { makeStyles, useTheme } from '@/shared/ui';

import { useCompleteParcelScan } from '../model/use-complete-parcel-scan';
import { ArrivalResultCard } from './arrival-result-card';
import { ScanInput } from './scan-input';
import { ScanRecordList } from './scan-record-list';
import { ZonePicker } from './zone-picker';

export interface ArrivalScanPanelProps {
  /** 화면이 보이는 동안 true — 입력칸이 포커스를 잡는다. */
  active: boolean;
}

/**
 * 택배 스캔 탭 (Figma 시안 없음 — 디자인 미대조). 바코드 스캐너로 운송장을 읽으면 바로 도착 처리한다.
 * 넓은 화면(노트북·태블릿)에서는 왼쪽에 입력·결과, 오른쪽에 구역·처리 기록을 둔다.
 */
export function ArrivalScanPanel({ active }: ArrivalScanPanelProps) {
  const styles = useStyles();
  const { size } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= size.wideLayout;
  const { submit, zone, setZone, isPending, result, records, counts } = useCompleteParcelScan();

  return (
    <View style={[styles.container, wide && styles.containerWide]}>
      <View style={[styles.column, wide && styles.columnWide]}>
        <ArrivalResultCard result={result} isPending={isPending} />
        <ScanInput active={active} onSubmit={submit} />
      </View>
      <View style={[styles.column, wide && styles.columnWide]}>
        <View style={styles.card}>
          <ZonePicker value={zone} onChange={setZone} />
        </View>
        <ScanRecordList items={records} counts={counts} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, shadow, spacing }) => ({
  container: { alignSelf: 'stretch', gap: spacing.lg },
  containerWide: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing['2xl'] },
  column: { alignSelf: 'stretch', gap: spacing.lg },
  columnWide: { flex: 1, alignSelf: 'flex-start' },
  card: {
    alignSelf: 'stretch',
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.bgSurface,
    ...shadow.card,
  },
}));
