import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { UserRole } from '@/entities/user';
import { logout, readAppAccessToken, useAuthStore } from '@/features/auth';
import { useRequestWithdrawal } from '@/features/contact-staff';
import { usePushPreference } from '@/features/push-notification';
import { SUPPORT_EMAIL } from '@/shared/constants';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import { confirmAsync, getAppVersion, openMail } from '@/shared/lib';
import { Badge, Card, ListRow, makeStyles, ScreenHeader, Switch, Typography } from '@/shared/ui';

import { SettingsSection } from './settings-section';

const ROLE_LABEL: Record<UserRole, string> = { STUDENT: '학생', TEACHER: '선생님' };

const MAIL_ERROR_MESSAGE = `메일 앱을 열 수 없어요. ${SUPPORT_EMAIL} 으로 보내 주세요.`;

/** 설정 — 홈 오른쪽 위 톱니 버튼으로 들어온다. 시안 없음 — admin 설정 화면 기준, 디자인 미대조. */
export function SettingsPage() {
  const styles = useStyles();
  const router = useRouter();
  const goBack = useGoBack();
  const bottomInset = useBottomScrollInset();
  const user = useAuthStore((state) => state.user);
  const authError = useAuthStore((state) => state.error);
  const push = usePushPreference({ getAccessToken: readAppAccessToken });
  const withdrawal = useRequestWithdrawal();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mailError, setMailError] = useState<string | null>(null);

  // 이 화면의 문구는 여기서 누른 로그아웃의 결과만 보여 준다. 들어올 때·떠날 때 지워
  // 홈에 떠 있던 자동 로그아웃 실패 문구나 지난 실패 문구가 남지 않게 한다 (admin 과 동일).
  useEffect(() => {
    useAuthStore.getState().setError(null);
    return () => useAuthStore.getState().setError(null);
  }, []);

  const handleContact = async () => {
    const opened = await openMail({ to: SUPPORT_EMAIL, subject: '[택배왔숑] 문의' });
    setMailError(opened ? null : MAIL_ERROR_MESSAGE);
  };

  const handleLogout = async () => {
    // 로그아웃하면 DataGSM 로그인을 처음부터 다시 해야 해서 한 번 확인한다.
    const confirmed = await confirmAsync({
      title: '로그아웃할까요?',
      confirmLabel: '로그아웃',
      destructive: true,
    });
    if (!confirmed) return;

    setIsLoggingOut(true);
    // 성공하면 가드가 로그인 화면으로 보낸다. 실패 문구는 스토어의 error 로 표시한다.
    await logout().catch(() => {});
    setIsLoggingOut(false);
  };

  const handleWithdraw = async () => {
    const confirmed = await confirmAsync({
      title: '회원 탈퇴를 요청할까요?',
      message:
        '학생생활안전부 채팅으로 탈퇴 요청을 보내요. 처리되면 개인정보와 이용 기록이 삭제되고 되돌릴 수 없어요.',
      confirmLabel: '탈퇴 요청',
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const roomId = await withdrawal.requestWithdrawal();
      // 채팅방은 탭 안 스택이라 push 대신 navigate 로 기존 탭 화면 위에 연다(설정 화면은 닫힌다).
      router.navigate({ pathname: '/chat/[roomId]', params: { roomId: String(roomId) } });
    } catch {
      // 실패 문구는 훅의 error 로 표시한다.
    }
  };

  const pushDescription = push.unsupported
    ? '이 기기에서는 푸시 알림을 받을 수 없어요'
    : push.permissionDenied
      ? '기기 설정에서 알림이 꺼져 있어요'
      : '택배 알림을 받아요';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="설정" onBack={goBack} />
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
      >
        <Card style={styles.account}>
          <View style={styles.accountTexts}>
            <Typography variant="headingH1" numberOfLines={1}>
              {user ? `${user.name}님` : '회원님'}
            </Typography>
            {user && (
              <Typography color="textSecondary" numberOfLines={1}>
                {user.email}
              </Typography>
            )}
          </View>
          {user && <Badge label={ROLE_LABEL[user.role]} />}
        </Card>

        <SettingsSection title="알림">
          <ListRow
            title="푸시 알림"
            description={pushDescription}
            accessory={
              <Switch
                accessibilityLabel="푸시 알림"
                accessibilityHint={pushDescription}
                value={push.enabled && !push.unsupported}
                onValueChange={push.setEnabled}
                disabled={push.unsupported}
                busy={push.isUpdating}
              />
            }
          />
          {push.permissionDenied && !push.unsupported && (
            <ListRow
              title="설정 열기"
              description="기기 설정에서 택배왔숑 알림을 허용해 주세요"
              showChevron
              onPress={push.openSystemSettings}
            />
          )}
        </SettingsSection>
        {push.error !== null && (
          <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
            {push.error}
          </Typography>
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
        {mailError !== null && (
          <Typography
            variant="caption"
            color="textDanger"
            align="center"
            accessibilityRole="alert"
            selectable
          >
            {mailError}
          </Typography>
        )}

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
          <ListRow
            title="회원 탈퇴"
            tone="danger"
            busy={withdrawal.isRequesting}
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
}));
