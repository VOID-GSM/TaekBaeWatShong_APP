import { View } from 'react-native';

import { minusXml } from '@/shared/assets/minus';
import { plusXml } from '@/shared/assets/plus';
import { IconButton, makeStyles, Typography } from '@/shared/ui';

import { INVITE_MAX_USES_MAX, INVITE_MAX_USES_MIN } from '../model/invite-code-format';

interface MaxUsesStepperProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** 초대 코드 하나로 등록할 수 있는 최대 인원 (1~20). 시안 없음 — 디자인 미대조. */
export function MaxUsesStepper({ value, onChange, disabled = false }: MaxUsesStepperProps) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <Typography variant="bodyMStrong">최대 사용 인원</Typography>
        <Typography variant="caption" color="textSecondary">
          {`${INVITE_MAX_USES_MIN}~${INVITE_MAX_USES_MAX}명까지 정할 수 있어요`}
        </Typography>
      </View>
      <View style={styles.controls}>
        <IconButton
          icon={minusXml}
          variant="soft"
          size="large"
          accessibilityLabel="인원 줄이기"
          disabled={disabled || value <= INVITE_MAX_USES_MIN}
          onPress={() => onChange(value - 1)}
        />
        <Typography
          variant="headingH1"
          align="center"
          accessibilityLabel={`최대 사용 인원 ${value}명`}
          accessibilityLiveRegion="polite"
          style={styles.value}
        >
          {`${value}명`}
        </Typography>
        <IconButton
          icon={plusXml}
          variant="soft"
          size="large"
          accessibilityLabel="인원 늘리기"
          disabled={disabled || value >= INVITE_MAX_USES_MAX}
          onPress={() => onChange(value + 1)}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ size, spacing }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, gap: spacing['2xs'] },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // '20명'까지 들어가도 버튼이 움직이지 않게 폭을 고정한다.
  value: { minWidth: size.touchTarget },
}));
