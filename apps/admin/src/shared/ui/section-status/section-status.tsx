import { ActivityIndicator, View } from 'react-native';

import { Button } from '../button';
import { Card } from '../card';
import { makeStyles, useTheme } from '../theme';
import { Typography } from '../typography';

export interface SectionStatusProps {
  /** 무엇을 불러오는지 — `도착한 택배`. 로딩 라벨·에러 문구·다시 시도 라벨에 쓴다. */
  subject: string;
  /** 있으면 에러, 없으면 로딩을 보여 준다. */
  errorMessage?: string;
  onRetry: () => void;
}

/** 데이터 영역 하나의 첫 로딩·에러 자리. 시안에 없는 상태라 기존 컴포넌트로 구성했다. */
export function SectionStatus({ subject, errorMessage, onRetry }: SectionStatusProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <Card style={styles.card}>
      {errorMessage === undefined ? (
        <ActivityIndicator color={colors.textBrand} accessibilityLabel={`${subject} 불러오는 중`} />
      ) : (
        <View style={styles.message}>
          <Typography align="center" accessibilityRole="alert">
            {subject} 정보를 불러오지 못했어요.
          </Typography>
          <Typography variant="caption" color="textSecondary" align="center">
            {errorMessage}
          </Typography>
          <Button
            variant="soft"
            size="small"
            label="다시 시도"
            accessibilityLabel={`${subject} 다시 시도`}
            onPress={onRetry}
            hitSlop={2}
            style={styles.retry}
          />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ size, spacing }) => ({
  card: { alignItems: 'center', justifyContent: 'center', minHeight: size.statusCard },
  message: { alignItems: 'center', gap: spacing.sm },
  retry: { alignSelf: 'center', paddingHorizontal: spacing['2xl'] },
}));
