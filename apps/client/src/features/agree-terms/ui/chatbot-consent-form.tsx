import { getTermsDocument } from '@taekbae/legal';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Checkbox, LegalDocumentBody, makeStyles, Typography, useTheme } from '@/shared/ui';

const SAVE_ERROR_MESSAGE = '동의 내용을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';

export interface ChatbotConsentFormProps {
  /** 동의를 저장한다. 실패하면 에러를 던진다. */
  onAgree: () => Promise<void>;
}

/** 챗봇을 처음 쓸 때 받는 선택 동의. 전문을 펼쳐 보여 주고, 체크해야 시작할 수 있다. 시안 없음 — 디자인 미대조. */
export function ChatbotConsentForm({ onAgree }: ChatbotConsentFormProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  const [isChecked, setChecked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const document = getTermsDocument('chatbot');

  if (document === undefined) return null;

  const handleSubmit = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onAgree();
    } catch {
      setError(SAVE_ERROR_MESSAGE);
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Typography variant="sectionTitle">챗봇을 쓰려면 동의가 필요해요</Typography>
        <Typography color="textSecondary">
          질문하면 내용이 국외의 AI 서비스로 전송돼요. 동의하지 않아도 위의 담당자 연결로 문의할 수
          있어요.
        </Typography>
        <LegalDocumentBody document={document} />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Checkbox
          checked={isChecked}
          onCheckedChange={setChecked}
          label={`[선택] ${document.title}`}
        />
        {error !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {error}
          </Typography>
        )}
        <Button
          label="동의하고 챗봇 시작하기"
          disabled={!isChecked}
          loading={isSaving}
          onPress={() => void handleSubmit()}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, spacing }) => ({
  container: { flex: 1 },
  content: { gap: spacing.md, padding: spacing.lg },
  footer: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: borderWidth.thin,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
}));
