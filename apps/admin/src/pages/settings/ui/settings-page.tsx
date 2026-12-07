import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { confirmAsync } from '@/shared/lib';
import { Badge, Card, ListRow, makeStyles, TopBar, Typography } from '@/shared/ui';

/** 설정 — 홈 오른쪽 위 톱니 버튼으로 들어온다. 시안 없음 — 디자인 미대조. */
export function SettingsPage() {
  const styles = useStyles();
  const router = useRouter();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const user = useAdminAuthStore((state) => state.user);
  const authError = useAdminAuthStore((state) => state.error);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // 이 화면의 문구는 여기서 누른 로그아웃의 결과만 보여 준다. 들어올 때·떠날 때 지워
  // 홈에 떠 있던 자동 로그아웃 실패 문구나 지난 실패 문구가 남지 않게 한다.
  useEffect(() => {
    useAdminAuthStore.getState().setError(null);
    return () => useAdminAuthStore.getState().setError(null);
  }, []);

  const handleLogout = async () => {
    // 로그아웃하면 OAuth 로그인을 처음부터 다시 해야 해서 한 번 확인한다.
    const confirmed = await confirmAsync({
      title: '로그아웃할까요?',
      confirmLabel: '로그아웃',
      destructive: true,
    });
    if (!confirmed) return;

    setIsLoggingOut(true);
    // 성공하면 가드가 로그인 화면으로 보낸다. 실패 문구는 스토어의 error 로 표시한다.
    await logoutAdmin().catch(() => {});
    setIsLoggingOut(false);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopBar title="설정" onBack={goBack} />
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <Card style={styles.account}>
          <View style={styles.accountTexts}>
            <Typography variant="headingH1" numberOfLines={1}>
              {user ? `${user.name}님` : '관리자님'}
            </Typography>
            {user && (
              <Typography color="textSecondary" numberOfLines={1}>
                {user.email}
              </Typography>
            )}
          </View>
          <Badge label="ADMIN" />
        </Card>

        <Card style={styles.group}>
          <ListRow
            title="관리자 초대"
            // 서버는 첫 관리자만 발급을 허용하지만 앱은 첫 관리자인지 알 수 없어, 메뉴는 모두에게 보이고 문구로 알린다.
            description="새 관리자에게 줄 초대 코드를 만들어요 (첫 관리자만)"
            showChevron
            accessibilityRole="link"
            onPress={() => router.push('/admin-invite')}
          />
        </Card>

        <Card style={styles.group}>
          <ListRow
            title="로그아웃"
            tone="danger"
            busy={isLoggingOut}
            onPress={() => void handleLogout()}
          />
        </Card>

        {authError !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {authError}
          </Typography>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  accountTexts: { flex: 1, gap: spacing['2xs'] },
  // 목록 행이 자기 여백·모서리를 가진다.
  group: { padding: 0 },
}));
