import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, type ListRenderItem, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OSS_LICENSES, type OssLicense } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { ListRow, makeStyles, ScreenHeader, Typography } from '@/shared/ui';

/** 설정 → 오픈소스 라이선스 목록. 시안 없음 — 디자인 미대조. */
export function OpenSourceLicensesPage() {
  const styles = useStyles();
  const router = useRouter();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();

  const renderItem = useCallback<ListRenderItem<OssLicense>>(
    ({ item }) => (
      <ListRow
        title={item.name}
        description={`${item.version} · ${item.license}`}
        showChevron
        accessibilityRole="link"
        onPress={() =>
          router.push({
            pathname: '/settings/licenses/[licenseId]',
            params: { licenseId: item.id },
          })
        }
      />
    ),
    [router],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="오픈소스 라이선스" onBack={goBack} />
      <FlatList
        data={OSS_LICENSES}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <Typography variant="caption" color="textSecondary" style={styles.intro}>
            이 앱은 아래 오픈소스 소프트웨어를 사용해요. 항목을 누르면 라이선스 전문을 볼 수 있어요.
          </Typography>
        }
        ListEmptyComponent={
          <Typography color="textTertiary" align="center">
            표시할 라이선스가 없어요.
          </Typography>
        }
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      />
    </SafeAreaView>
  );
}

const keyExtractor = (item: OssLicense) => item.id;

function Separator() {
  const styles = useStyles();
  return <View style={styles.separator} />;
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: { paddingTop: spacing.sm, paddingHorizontal: spacing.lg },
  intro: { paddingHorizontal: spacing.xs, paddingBottom: spacing.md },
  separator: { height: spacing.xs },
}));
