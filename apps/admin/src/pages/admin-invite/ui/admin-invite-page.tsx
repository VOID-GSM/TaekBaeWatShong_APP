import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IssueAdminInviteCodePanel } from '@/features/issue-admin-invite-code';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { makeStyles, TopBar } from '@/shared/ui';

/** 관리자 초대 — 설정 화면의 '관리자 초대'로 들어온다. 시안 없음 — 디자인 미대조. */
export function AdminInvitePage() {
  const styles = useStyles();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <TopBar title="관리자 초대" onBack={goBack} />
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <IssueAdminInviteCodePanel />
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
}));
