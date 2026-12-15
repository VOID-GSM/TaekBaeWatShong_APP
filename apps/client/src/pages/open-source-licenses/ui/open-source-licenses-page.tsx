import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, type ListRenderItem, View } from 'react-native';

import { OSS_LICENSES, type OssLicense } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import {
  GlassScreen,
  ListRow,
  makeStyles,
  ScreenHeader,
  Typography,
  useGlassHeader,
} from '@/shared/ui';

/** 설정 → 오픈소스 라이선스 목록. 시안 없음 — 디자인 미대조. */
export function OpenSourceLicensesPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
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
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<ScreenHeader title="오픈소스 라이선스" onBack={goBack} />}
    >
      <FlatList
        data={OSS_LICENSES}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <Typography color="textTertiary" align="center">
            표시할 라이선스가 없어요.
          </Typography>
        }
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      />
    </GlassScreen>
  );
}

const keyExtractor = (item: OssLicense) => item.id;

function Separator() {
  const styles = useStyles();
  return <View style={styles.separator} />;
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: { paddingTop: spacing.sm, paddingHorizontal: spacing.xl },
  intro: { paddingHorizontal: spacing.xs, paddingBottom: spacing.md },
  separator: { height: spacing.xs },
}));
