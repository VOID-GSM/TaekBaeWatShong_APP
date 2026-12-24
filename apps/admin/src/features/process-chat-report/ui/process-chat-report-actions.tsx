import { View } from 'react-native';

import { Button, makeStyles } from '@/shared/ui';

import type { ChatReportAction } from '../model/use-process-chat-report';

export interface ProcessChatReportActionsProps {
  /** 카드마다 버튼 이름이 같아, 스크린 리더에서 어느 신고인지 알 수 있게 앞에 붙인다. */
  subject: string;
  /** 이미 숨긴 메시지면(같은 메시지의 다른 신고에서 숨김) 숨기기 버튼을 뺀다. */
  messageHidden: boolean;
  loading: boolean;
  disabled: boolean;
  onProcess: (action: ChatReportAction) => void;
}

/** 처리 전 신고 카드의 버튼 — 메시지 숨기고 완료 · 처리 완료 · 기각. 시안 없음 — 디자인 미대조. */
export function ProcessChatReportActions({
  subject,
  messageHidden,
  loading,
  disabled,
  onProcess,
}: ProcessChatReportActionsProps) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      {!messageHidden && (
        <Button
          size="small"
          variant="brand"
          label="메시지 숨기고 처리 완료"
          accessibilityLabel={`${subject}, 메시지 숨기고 처리 완료`}
          loading={loading}
          disabled={disabled}
          onPress={() => onProcess('hide')}
        />
      )}
      <View style={styles.row}>
        <Button
          size="small"
          variant="outline"
          label="기각"
          accessibilityLabel={`${subject}, 기각`}
          disabled={disabled}
          onPress={() => onProcess('reject')}
          style={styles.flex}
        />
        <Button
          size="small"
          variant="soft"
          label="처리 완료"
          accessibilityLabel={`${subject}, 처리 완료`}
          disabled={disabled}
          onPress={() => onProcess('resolve')}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
