import { getTermsDocument } from '@taekbae/legal';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { Button, LegalDocumentBody, makeStyles, ScreenHeader, Typography } from '@/shared/ui';

/** 설정 → 약관 한 개의 전문. 시안 없음 — 디자인 미대조. */
export function LegalDocumentPage() {
  const styles = useStyles();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const document = typeof documentId === 'string' ? getTermsDocument(documentId) : undefined;

  if (document === undefined) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScreenHeader title="약관" onBack={goBack} />
        <View style={styles.notFound}>
          <Typography align="center" accessibilityRole="alert">
            약관을 찾을 수 없어요.
          </Typography>
          <Button label="뒤로 가기" variant="outline" onPress={goBack} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title={document.title} onBack={goBack} />
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <LegalDocumentBody document={document} />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: { paddingTop: spacing.sm, paddingHorizontal: spacing.lg },
  notFound: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing['2xl'] },
}));
