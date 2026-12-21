import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { infoSmallXml } from '@/shared/assets/info-small';
import { Button, Card, makeStyles, Typography, useTheme } from '@/shared/ui';

import { useIssueAdminInviteCode } from '../model/use-issue-admin-invite-code';
import { InviteCodeResultCard } from './invite-code-result-card';
import { MaxUsesStepper } from './max-uses-stepper';

const VALIDITY_NOTICE =
  "초대 코드는 24시간 동안 쓸 수 있어요. 받은 사람은 로그인 화면의 '초대 코드로 처음 등록하기'에서 입력해요.";

/**
 * 관리자 초대 코드 발급 — 인원을 정해 학생생활안전부 관리자 코드를 만들고, 받은 코드를 복사·공유한다.
 * 코드 원문은 발급 응답에서만 볼 수 있어 화면 상태에만 둔다. 시안 없음 — 디자인 미대조.
 */
export function IssueAdminInviteCodePanel() {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const { maxUses, setMaxUses, issue, inviteCode, errorMessage, isPending } =
    useIssueAdminInviteCode();

  return (
    <View style={styles.container}>
      <View style={styles.info}>
        <SvgXml
          xml={infoSmallXml}
          width={size.iconXs}
          height={size.iconXs}
          color={colors.textBrand}
        />
        <Typography variant="caption" color="textBrandStrong" style={styles.flex}>
          {VALIDITY_NOTICE}
        </Typography>
      </View>

      <Card style={styles.form}>
        <MaxUsesStepper value={maxUses} onChange={setMaxUses} disabled={isPending} />
        <Button
          variant="brand"
          label={inviteCode ? '새 초대 코드 만들기' : '초대 코드 만들기'}
          loading={isPending}
          onPress={issue}
        />
      </Card>

      {errorMessage !== null && (
        <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
          {errorMessage}
        </Typography>
      )}

      {inviteCode !== null && (
        <InviteCodeResultCard key={inviteCode.code} inviteCode={inviteCode} />
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  container: { alignSelf: 'stretch', gap: spacing.lg },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgBrandSoft,
  },
  form: { gap: spacing.xl },
  flex: { flex: 1 },
}));
