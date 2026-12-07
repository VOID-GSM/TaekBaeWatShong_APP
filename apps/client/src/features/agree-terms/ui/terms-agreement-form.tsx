import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Checkbox, Icon, makeStyles, Typography, useTheme } from '@/shared/ui';

import { type TermsDocument, termsDocuments } from '../config/terms';
import { agreeToTerms } from '../model/terms-agreement';

type DocumentId = TermsDocument['id'];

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
  const [checked, setChecked] = useState<Record<DocumentId, boolean>>({
    service: false,
    privacy: false,
  });
  const [expanded, setExpanded] = useState<DocumentId | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errorMessage = error ?? declineError;

  const isAllChecked = termsDocuments.every((document) => checked[document.id]);
  const canSubmit = termsDocuments.every((document) => !document.required || checked[document.id]);

  const setAll = (value: boolean) => setChecked({ service: value, privacy: value });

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
          {termsDocuments.map((document) => {
            const isExpanded = expanded === document.id;
            return (
              <View key={document.id}>
                <View style={styles.itemRow}>
                  <Checkbox
                    checked={checked[document.id]}
                    onCheckedChange={(value) =>
                      setChecked((prev) => ({ ...prev, [document.id]: value }))
                    }
                    label={`${document.required ? '[필수]' : '[선택]'} ${document.title}`}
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
                {isExpanded && <TermsDocumentBody document={document} />}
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
          disabled={!canSubmit}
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

function TermsDocumentBody({ document }: { document: TermsDocument }) {
  const styles = useStyles();

  return (
    <View style={styles.body}>
      {document.sections.map((section, index) => (
        <View key={section.heading ?? index} style={styles.section}>
          {section.heading !== undefined && (
            <Typography variant="bodyMStrong">{section.heading}</Typography>
          )}
          {section.lines.map((line) => (
            <Typography key={line} variant="caption" color="textSecondary">
              {line}
            </Typography>
          ))}
        </View>
      ))}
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
  body: {
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  section: { gap: spacing.xs },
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
