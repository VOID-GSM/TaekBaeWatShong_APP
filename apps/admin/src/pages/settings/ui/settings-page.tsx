import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { logoutAdmin, useAdminAuthStore } from '@/features/auth';
import { SUPPORT_EMAIL } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { confirmAsync, getAppVersion, type MailOptions, openMail } from '@/shared/lib';
import { Badge, Button, Card, ListRow, makeStyles, TopBar, Typography } from '@/shared/ui';

import { SettingsSection } from './settings-section';

type MailSource = 'support' | 'withdraw';

const MAIL_ERROR_MESSAGE = `메일 앱을 열 수 없어요. ${SUPPORT_EMAIL} 으로 보내 주세요.`;

/** 설정 — 홈 오른쪽 위 톱니 버튼으로 들어온다. 시안 없음 — 디자인 미대조. */
export function SettingsPage() {
  const styles = useStyles();
  const router = useRouter();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const user = useAdminAuthStore((state) => state.user);
  const authError = useAdminAuthStore((state) => state.error);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // 누른 행이 있는 섹션 바로 아래에 실패 문구를 보여 준다 — 아래쪽 '회원 탈퇴'에서 실패해도 보이게.
  const [mailError, setMailError] = useState<MailSource | null>(null);
  const [isEmailCopied, setIsEmailCopied] = useState(false);

  // 이 화면의 문구는 여기서 누른 로그아웃의 결과만 보여 준다. 들어올 때·떠날 때 지워
  // 홈에 떠 있던 자동 로그아웃 실패 문구나 지난 실패 문구가 남지 않게 한다.
  useEffect(() => {
    useAdminAuthStore.getState().setError(null);
    return () => useAdminAuthStore.getState().setError(null);
  }, []);

  const sendMail = async (source: MailSource, options: Omit<MailOptions, 'to'>) => {
    const opened = await openMail({ to: SUPPORT_EMAIL, ...options });
    setMailError(opened ? null : source);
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
    // 관리자 앱의 채팅 상대는 사용자뿐이라, 탈퇴 요청은 문의 이메일로 받는다.
    const confirmed = await confirmAsync({
      title: '탈퇴 요청 메일을 보낼까요?',
      message:
        '문의 이메일로 관리자 계정 탈퇴 요청을 보내요. 처리되면 계정과 이용 기록이 삭제되고 되돌릴 수 없어요.',
      confirmLabel: '메일 쓰기',
      destructive: true,
    });
    if (!confirmed) return;

    await sendMail('withdraw', {
      subject: '[택배왔숑] 관리자 계정 탈퇴 요청',
      body: [
        '관리자 계정 탈퇴를 요청합니다.',
        '',
        `이름: ${user?.name ?? ''}`,
        `이메일: ${user?.email ?? ''}`,
      ].join('\n'),
    });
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

        <SettingsSection>
          <ListRow
            title="관리자 초대"
            // 서버는 첫 관리자만 발급을 허용하지만 앱은 첫 관리자인지 알 수 없어, 메뉴는 모두에게 보이고 문구로 알린다.
            description="새 관리자에게 줄 초대 코드를 만들어요 (첫 관리자만)"
            showChevron
            accessibilityRole="link"
            onPress={() => router.push('/admin-invite')}
          />
        </SettingsSection>

        <SettingsSection title="지원">
          <ListRow
            title="문의하기"
            description={SUPPORT_EMAIL}
            showChevron
            accessibilityRole="link"
            onPress={() => void sendMail('support', { subject: '[택배왔숑] 문의' })}
          />
        </SettingsSection>
        {mailError === 'support' && mailErrorNotice}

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
            title="개인정보 처리방침"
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
            title="오픈소스 라이선스"
            showChevron
            accessibilityRole="link"
            onPress={() => router.push('/settings/licenses')}
          />
          <ListRow title="앱 버전" value={getAppVersion()} />
        </SettingsSection>

        <SettingsSection title="계정 관리">
          <ListRow
            title="로그아웃"
            tone="danger"
            busy={isLoggingOut}
            onPress={() => void handleLogout()}
          />
          <ListRow title="회원 탈퇴" tone="danger" onPress={() => void handleWithdraw()} />
        </SettingsSection>
        {mailError === 'withdraw' && mailErrorNotice}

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
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  accountTexts: { flex: 1, gap: spacing['2xs'] },
  mailError: { alignItems: 'center', gap: spacing.sm },
  copy: { alignSelf: 'center', paddingHorizontal: spacing['2xl'] },
}));
