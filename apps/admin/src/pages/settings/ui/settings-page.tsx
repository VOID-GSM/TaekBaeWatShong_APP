import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { adminRoleLabel } from '@/entities/user';
import {
  logoutAdmin,
  useAdminAuthStore,
  useCanIssueAdminInviteCode,
  useWithdrawAccount,
} from '@/features/auth';
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { confirmAsync, getAppVersion, openLink, openMail } from '@/shared/lib';
import {
  Badge,
  Button,
  Card,
  GlassScreen,
  ListRow,
  makeStyles,
  TopBar,
  Typography,
  useGlassHeader,
} from '@/shared/ui';

import { SettingsSection } from './settings-section';

const MAIL_ERROR_MESSAGE = `메일 앱을 열 수 없어요. ${SUPPORT_EMAIL} 으로 보내 주세요.`;
const PRIVACY_POLICY_ERROR_MESSAGE = `개인정보 처리방침을 열 수 없어요. ${PRIVACY_POLICY_URL} 로 접속해 주세요.`;

/** 설정 — 홈 오른쪽 위 톱니 버튼으로 들어온다. 시안 없음 — 디자인 미대조. */
export function SettingsPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const router = useRouter();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const user = useAdminAuthStore((state) => state.user);
  const canIssueInviteCode = useCanIssueAdminInviteCode();
  const authError = useAdminAuthStore((state) => state.error);
  const withdrawal = useWithdrawAccount();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [privacyPolicyError, setPrivacyPolicyError] = useState(false);
  const [mailError, setMailError] = useState(false);
  const [isEmailCopied, setIsEmailCopied] = useState(false);

  // 이 화면의 문구는 여기서 누른 로그아웃의 결과만 보여 준다. 들어올 때·떠날 때 지워
  // 홈에 떠 있던 자동 로그아웃 실패 문구나 지난 실패 문구가 남지 않게 한다.
  useEffect(() => {
    useAdminAuthStore.getState().setError(null);
    return () => useAdminAuthStore.getState().setError(null);
  }, []);

  const handleOpenPrivacyPolicy = async () => {
    setPrivacyPolicyError(!(await openLink(PRIVACY_POLICY_URL)));
  };

  const handleContact = async () => {
    const opened = await openMail({ to: SUPPORT_EMAIL, subject: '[택배왔숑] 문의' });
    setMailError(!opened);
    setIsEmailCopied(false);
  };

  const handleCopyEmail = async () => {
    try {
      await Clipboard.setStringAsync(SUPPORT_EMAIL);
      setIsEmailCopied(true);
    } catch {
      // 복사도 안 되면 화면에 보이는 주소를 직접 적어 보내면 된다.
    }
  };

  const handleWithdraw = async () => {
    const confirmed = await confirmAsync({
      title: '정말 탈퇴할까요?',
      message:
        "계정이 삭제되고 되돌릴 수 없어요. 처리한 택배·채팅 기록은 '탈퇴한 사용자'로 남아요.",
      confirmLabel: '탈퇴',
      destructive: true,
    });
    if (!confirmed) return;

    // 성공하면 세션이 비워져 가드가 로그인 화면으로 보낸다.
    // 실패 문구(마지막 관리자·첫 관리자 등 서버 문구)는 훅의 error 로 표시한다.
    await withdrawal.withdraw();
  };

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

  const mailErrorNotice = (
    <View style={styles.mailError}>
      <Typography
        variant="caption"
        color="textDanger"
        align="center"
        accessibilityRole="alert"
        selectable
      >
        {MAIL_ERROR_MESSAGE}
      </Typography>
      <Button
        variant="soft"
        size="small"
        label={isEmailCopied ? '주소를 복사했어요' : '주소 복사'}
        accessibilityLabel={
          isEmailCopied ? '문의 이메일 주소를 복사했어요' : '문의 이메일 주소 복사'
        }
        onPress={() => void handleCopyEmail()}
        hitSlop={2}
        style={styles.copy}
      />
    </View>
  );

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<TopBar title="설정" onBack={goBack} />}
    >
      <ScrollView
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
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
          <Badge label={adminRoleLabel(user)} />
        </Card>

        {/* 서버는 첫 관리자 계정만 발급을 허용한다. 서버가 발급 가능 여부를 보내지 않으면(구버전) 메뉴를 보여 주고 문구로 알린다. */}
        {canIssueInviteCode && (
          <SettingsSection>
            <ListRow
              title="관리자 초대"
              showChevron
              accessibilityRole="link"
              onPress={() => router.push('/admin-invite')}
            />
          </SettingsSection>
        )}

        <SettingsSection title="지원">
          <ListRow
            title="문의하기"
            description={SUPPORT_EMAIL}
            showChevron
            accessibilityRole="link"
            onPress={() => void handleContact()}
          />
        </SettingsSection>
        {mailError && mailErrorNotice}

        <SettingsSection title="정보">
          <ListRow
            title="서비스 이용약관"
            showChevron
            accessibilityRole="link"
            onPress={() =>
              router.push({
                pathname: '/settings/terms/[documentId]',
                params: { documentId: 'service' },
              })
            }
          />
          <ListRow
            title="개인정보 수집·이용 동의"
            showChevron
            accessibilityRole="link"
            onPress={() =>
              router.push({
                pathname: '/settings/terms/[documentId]',
                params: { documentId: 'privacy' },
              })
            }
          />
          <ListRow
            title="개인정보 처리방침"
            showChevron
            accessibilityRole="link"
            onPress={() => void handleOpenPrivacyPolicy()}
          />
          <ListRow
            title="오픈소스 라이선스"
            showChevron
            accessibilityRole="link"
            onPress={() => router.push('/settings/licenses')}
          />
          <ListRow title="앱 버전" value={getAppVersion()} />
        </SettingsSection>
        {privacyPolicyError && (
          <Typography
            variant="caption"
            color="textDanger"
            align="center"
            accessibilityRole="alert"
            selectable
          >
            {PRIVACY_POLICY_ERROR_MESSAGE}
          </Typography>
        )}

        <SettingsSection title="계정 관리">
          <ListRow
            title="로그아웃"
            tone="danger"
            busy={isLoggingOut}
            onPress={() => void handleLogout()}
          />
          <ListRow
            title="회원 탈퇴"
            tone="danger"
            busy={withdrawal.isWithdrawing}
            onPress={() => void handleWithdraw()}
          />
        </SettingsSection>

        {withdrawal.error !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {withdrawal.error}
          </Typography>
        )}

        {authError !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {authError}
          </Typography>
        )}
      </ScrollView>
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  accountTexts: { flex: 1, gap: spacing['2xs'] },
  mailError: { alignItems: 'center', gap: spacing.sm },
  copy: { alignSelf: 'center', paddingHorizontal: spacing['2xl'] },
}));
