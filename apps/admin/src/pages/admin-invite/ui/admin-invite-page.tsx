import { ScrollView } from 'react-native';

import { IssueAdminInviteCodePanel } from '@/features/issue-admin-invite-code';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { GlassScreen, makeStyles, TopBar, useGlassHeader } from '@/shared/ui';

/** 관리자 초대 — 설정 화면의 '관리자 초대'로 들어온다. 시안 없음 — 디자인 미대조. */
export function AdminInvitePage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<TopBar title="관리자 초대" onBack={goBack} />}
    >
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <IssueAdminInviteCodePanel />
      </ScrollView>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
}));
