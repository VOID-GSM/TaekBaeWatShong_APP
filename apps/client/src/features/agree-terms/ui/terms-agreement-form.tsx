import { type TermsDocument, termsDocuments } from '@taekbae/legal';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Checkbox,
  Icon,
  LegalDocumentBody,
  makeStyles,
  Typography,
  useTheme,
} from '@/shared/ui';

import { agreeToTerms } from '../model/terms-agreement';

type DocumentId = TermsDocument['id'];

// 선택 동의(챗봇)는 그 기능을 처음 쓸 때 따로 받는다.
const requiredDocuments = termsDocuments.filter((document) => document.required);

const SAVE_ERROR_MESSAGE = '동의 내용을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';

export interface TermsAgreementFormProps {
  /** 동의하지 않고 나가기. 보통 로그아웃이다. */
  onDecline: () => void;
  /** 나가기(로그아웃)에 실패했을 때 보여 줄 문구. */
  declineError?: string | null;
}

/** 필수 약관 동의 목록 + 하단 동의 버튼. 동의하면 스토어 상태가 agreed 로 바뀌고, 라우트 가드가 홈으로 보낸다. */
export function TermsAgreementForm({ onDecline, declineError = null }: TermsAgreementFormProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { spacing } = useTheme();
  const [checked, setChecked] = useState<Partial<Record<DocumentId, boolean>>>({});
  const [expanded, setExpanded] = useState<DocumentId | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errorMessage = error ?? declineError;

  const isAllChecked = requiredDocuments.every((document) => checked[document.id]);

  const setAll = (value: boolean) =>
    setChecked(Object.fromEntries(requiredDocuments.map((document) => [document.id, value])));

  const handleSubmit = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await agreeToTerms();
    } catch {
      setError(SAVE_ERROR_MESSAGE);
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.allRow}>
          <Checkbox
            checked={isAllChecked}
            onCheckedChange={setAll}
            label="전체 동의"
            labelVariant="bodyL"
          />
        </View>

        <View style={styles.list}>
          {requiredDocuments.map((document) => {
            const isExpanded = expanded === document.id;
            return (
              <View key={document.id}>
                <View style={styles.itemRow}>
                  <Checkbox
                    checked={checked[document.id] === true}
                    onCheckedChange={(value) =>
                      setChecked((prev) => ({ ...prev, [document.id]: value }))
                    }
                    label={`[필수] ${document.title}`}
                    style={styles.itemCheckbox}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${document.title} ${isExpanded ? '접기' : '전문 보기'}`}
                    accessibilityState={{ expanded: isExpanded }}
                    onPress={() => setExpanded(isExpanded ? null : document.id)}
                    style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
                  >
                    <Typography variant="caption" color="textSecondary">
                      {isExpanded ? '접기' : '보기'}
                    </Typography>
                    <Icon name={isExpanded ? 'chevronDown' : 'chevronRight'} />
                  </Pressable>
                </View>
                {isExpanded && <LegalDocumentBody document={document} style={styles.body} />}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {errorMessage !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {errorMessage}
          </Typography>
        )}
        <Button
          label="동의하고 시작하기"
          disabled={!isAllChecked}
          loading={isSaving}
          onPress={() => void handleSubmit()}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onDecline}
          disabled={isSaving}
          hitSlop={8}
          style={({ pressed }) => [styles.decline, pressed && styles.pressed]}
        >
          <Typography variant="caption" color="textTertiary" align="center">
            동의하지 않고 나가기
          </Typography>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ borderWidth, colors, opacity, radius, size, spacing }) => ({
  container: { flex: 1 },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing['2xl'],
    paddingBottom: spacing['2xl'],
  },
  allRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.bgSubtle,
  },
  list: { gap: spacing.xs, paddingHorizontal: spacing.lg },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemCheckbox: { flex: 1 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['2xs'],
    minHeight: size.touchTarget,
  },
  body: { marginBottom: spacing.sm },
  footer: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing['2xl'],
    borderTopWidth: borderWidth.thin,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
  decline: { alignSelf: 'center', minHeight: size.touchTarget, justifyContent: 'center' },
  pressed: { opacity: opacity.pressed },
}));
