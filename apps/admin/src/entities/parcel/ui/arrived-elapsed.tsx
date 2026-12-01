import { useNow } from '@/shared/hooks';
import { makeStyles, Typography } from '@/shared/ui';

import { formatArrivedFor } from '../lib/format';

/** 도착 후 지난 시간. 초마다 바뀌는 건 이 글자뿐이라 시계를 여기에 두어 다시 그리는 범위를 줄인다. */
export function ArrivedElapsed({ since }: { since: Date }) {
  const styles = useStyles();
  const now = useNow(1000);
  const elapsed = formatArrivedFor(now.getTime() - since.getTime());

  return (
    <Typography
      color="textDanger"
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
