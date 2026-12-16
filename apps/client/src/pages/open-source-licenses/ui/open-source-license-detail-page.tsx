import { useLocalSearchParams } from 'expo-router';
import { Linking, ScrollView, View } from 'react-native';

import { findOssLicense } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  GlassScreen,
  ListRow,
  makeStyles,
  ScreenHeader,
  Typography,
  useGlassHeader,
} from '@/shared/ui';

/** 설정 → 오픈소스 라이선스 → 패키지 하나의 라이선스 전문. 시안 없음 — 디자인 미대조. */
export function OpenSourceLicenseDetailPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const { licenseId } = useLocalSearchParams<{ licenseId: string }>();
  const license = typeof licenseId === 'string' ? findOssLicense(licenseId) : undefined;

  if (license === undefined) {
    return (
      <GlassScreen
        style={styles.screen}
        glass={glass}
        header={<ScreenHeader title="오픈소스 라이선스" onBack={goBack} />}
      >
        <View style={styles.notFound}>
          <Typography align="center" accessibilityRole="alert">
            라이선스를 찾을 수 없어요.
          </Typography>
          <Button label="뒤로 가기" variant="outline" onPress={goBack} />
        </View>
      </GlassScreen>
    );
  }

  const { repository } = license;

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<ScreenHeader title={license.name} onBack={goBack} />}
    >
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <Card style={styles.summary}>
          <View style={styles.summaryTexts}>
            <Typography variant="headingH1">{license.name}</Typography>
            <Typography color="textSecondary">{license.version}</Typography>
          </View>
          <Badge label={license.license} tone="neutral" />
        </Card>

        {repository !== null && (
          <Card style={styles.group}>
            <ListRow
              title="저장소"
              description={repository}
              showChevron
              accessibilityRole="link"
              // 브라우저를 열 수 없으면 아무 일도 하지 않는다 — 주소는 화면에 보이고 있다.
              onPress={() => void Linking.openURL(repository).catch(() => {})}
            />
          </Card>
        )}

        <Card>
          {license.text === null ? (
            <Typography color="textSecondary">
              이 패키지에는 라이선스 전문 파일이 없어요. 라이선스 종류: {license.license}
            </Typography>
          ) : (
            <Typography variant="caption" color="textSecondary" selectable>
              {license.text}
            </Typography>
          )}
        </Card>
      </ScrollView>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: { gap: spacing.md, paddingTop: spacing.sm, paddingHorizontal: spacing.xl },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  summaryTexts: { flex: 1, gap: spacing['2xs'] },
  // 목록 행이 자기 여백·모서리를 가진다.
  group: { padding: 0 },
  notFound: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing['2xl'] },
}));
