import type { TermsDocument } from '@taekbae/legal';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { makeStyles } from '../theme';
import { Typography } from '../typography';

export interface LegalDocumentBodyProps {
  document: TermsDocument;
  style?: StyleProp<ViewStyle>;
}

/**
 * 약관 한 개의 조항 목록 (연한 회색 상자). 약관 동의 화면의 펼친 전문과 설정의 약관 전문 화면이 같이 쓴다.
 * 시안 없음 — 디자인 미대조.
 */
export function LegalDocumentBody({ document, style }: LegalDocumentBodyProps) {
  const styles = useStyles();

  return (
    <View style={[styles.body, style]}>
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

const useStyles = makeStyles(({ borderWidth, colors, radius, spacing }) => ({
  body: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: borderWidth.thin,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  section: { gap: spacing.xs },
}));
