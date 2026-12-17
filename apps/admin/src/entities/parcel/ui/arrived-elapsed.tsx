import { useNow } from '@/shared/hooks';
import { makeStyles, Typography } from '@/shared/ui';

import { formatArrivedFor } from '../lib/format';

export interface ArrivedElapsedProps {
  since: Date;
  /** 방치(도착 후 24시간 경과)면 빨갛게 강조한다. */
  isOverdue?: boolean;
}

/** 도착 후 지난 시간. 초마다 바뀌는 건 이 글자뿐이라 시계를 여기에 두어 다시 그리는 범위를 줄인다. */
export function ArrivedElapsed({ since, isOverdue = false }: ArrivedElapsedProps) {
  const styles = useStyles();
  const now = useNow(1000);
  const elapsed = formatArrivedFor(now.getTime() - since.getTime());

  return (
    <Typography
      variant="bodyMStrong"
      color={isOverdue ? 'textDanger' : 'textPrimary'}
      accessibilityLabel={`도착 후 ${elapsed} 지남`}
      style={styles.tabular}
    >
      {elapsed}
    </Typography>
  );
}

const useStyles = makeStyles(() => ({
  // 초마다 바뀌는 숫자 폭이 흔들리지 않게 한다.
  tabular: { fontVariant: ['tabular-nums'] },
}));
