import type { ParcelDelegateCandidate } from '@taekbae/types';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button, Card, ListRow, makeStyles, TextField, Typography, useTheme } from '@/shared/ui';

import { formatCandidateInfo } from '../model/format-candidate';
import { useDelegateCandidates } from '../model/use-delegate-candidates';

export interface DelegateCandidateSearchProps {
  onSelect: (candidate: ParcelDelegateCandidate) => void;
  /** 지정하는 중이면 다른 사람을 고르지 못하게 막는다. */
  disabled: boolean;
}

/** 서버가 한 번에 주는 최대 인원. 이만큼 오면 찾는 사람이 빠졌을 수 있다. */
const MAX_CANDIDATES = 20;

/** 이름·학번으로 대리 수령인을 찾아 고른다. 시안 없음 — 디자인 미대조. */
export function DelegateCandidateSearch({ onSelect, disabled }: DelegateCandidateSearchProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [input, setInput] = useState('');
  const { candidates, isTooShort, error, refetch } = useDelegateCandidates(input);

  const renderResult = () => {
    if (isTooShort) return null;

    if (candidates === undefined) {
      return error === null ? (
        <ActivityIndicator
          color={colors.textBrand}
          accessibilityLabel="대리 수령인을 찾는 중"
          style={styles.status}
        />
      ) : (
        <View style={styles.status}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            검색하지 못했어요.
          </Typography>
          <Typography color="textSecondary" align="center">
            {error.message}
          </Typography>
          <Button label="다시 시도" variant="outline" size="m" onPress={refetch} />
        </View>
      );
    }

    if (candidates.length === 0) {
      return (
        <Typography
          color="textSecondary"
          align="center"
          accessibilityLiveRegion="polite"
          style={styles.status}
        >
          찾는 사람이 없어요. 이름이나 학번을 확인해 주세요.
        </Typography>
      );
    }

    return (
      <>
        <Card style={styles.list}>
          {candidates.map((candidate) => {
            const info = formatCandidateInfo(candidate);
            return (
              <ListRow
                key={candidate.id}
                title={candidate.name}
                description={info}
                // 이름이 같은 사람을 스크린 리더로도 구분할 수 있게 학년·반까지 이름으로 읽는다.
                accessibilityLabel={`${candidate.name}, ${info}`}
                accessibilityHint="대리 수령인으로 지정해요"
                showChevron
                disabled={disabled}
                onPress={() => onSelect(candidate)}
              />
            );
          })}
        </Card>
        {candidates.length >= MAX_CANDIDATES && (
          <Typography variant="caption" color="textSecondary" align="center">
            {MAX_CANDIDATES}명까지만 보여요. 찾는 사람이 없으면 이름을 더 길게 입력해 주세요.
          </Typography>
        )}
      </>
    );
  };

  return (
    <View style={styles.container}>
      <TextField
        label="대리 수령인 찾기"
        placeholder="이름 또는 학번"
        helperText="두 글자 이상 입력해 주세요. 학번은 전체를 입력해야 해요."
        value={input}
        onChangeText={setInput}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {renderResult()}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: { gap: spacing.lg },
  status: { gap: spacing.sm, paddingVertical: spacing['2xl'], alignItems: 'center' },
  list: { padding: 0 },
}));
