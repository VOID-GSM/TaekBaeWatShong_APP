import type { AdminInviteCode } from '@taekbae/types';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { alertSmallXml } from '@/shared/assets/alert-small';
import { checkXml } from '@/shared/assets/check';
import { copyXml } from '@/shared/assets/copy';
import { shareXml } from '@/shared/assets/share';
import { Button, Card, makeStyles, Typography, useTheme } from '@/shared/ui';

import {
  buildInviteShareMessage,
  formatAdminType,
  formatInviteExpiresAt,
} from '../model/invite-code-format';

/** 복사 버튼 라벨을 '복사됨'으로 보여 주는 시간 */
const COPIED_FEEDBACK_MS = 2000;

interface InviteCodeResultCardProps {
  inviteCode: AdminInviteCode;
}

/**
 * 발급한 초대 코드 — 크게 보여 주고 복사·공유한다. 시안 없음 — 디자인 미대조.
 * 새 코드를 받으면 복사·실패 표시가 남지 않게 `key={code}` 로 다시 그린다.
 */
export function InviteCodeResultCard({ inviteCode }: InviteCodeResultCardProps) {
  const styles = useStyles();
  const { colors, size } = useTheme();
  const { code, expiresAt, maxUses, adminType } = inviteCode;
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(code);
      setActionError(null);
      setCopied(true);
    } catch {
      setActionError('코드를 복사하지 못했어요. 코드를 직접 적어 전달해 주세요.');
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: buildInviteShareMessage(code) });
      setActionError(null);
    } catch {
      setActionError('공유 창을 열지 못했어요. 복사해서 전달해 주세요.');
    }
  };

  const iconProps = { width: size.iconS, height: size.iconS, color: colors.textBrand };

  return (
    <Card style={styles.card}>
      <Typography variant="caption" color="textSecondary" align="center">
        초대 코드
      </Typography>
      <Typography
        variant="displayNumber"
        align="center"
        selectable
        // 낭독기가 코드를 한 단어로 읽지 않게 글자마다 띄운다.
        accessibilityLabel={`초대 코드 ${code.replace(/-/g, '').split('').join(' ')}`}
        style={styles.code}
      >
        {code}
      </Typography>
      <Typography color="textSecondary" align="center">
        {[
          formatAdminType(adminType),
          `${formatInviteExpiresAt(expiresAt)}까지`,
          `최대 ${maxUses}명`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Typography>

      <View style={styles.actions}>
        <Button
          variant="soft"
          size="small"
          label={copied ? '복사됨' : '복사'}
          accessibilityLabel={copied ? '초대 코드 복사됨' : '초대 코드 복사'}
          leftIcon={<SvgXml xml={copied ? checkXml : copyXml} {...iconProps} />}
          onPress={() => void handleCopy()}
          style={styles.action}
        />
        <Button
          variant="soft"
          size="small"
          label="공유"
          accessibilityLabel="초대 코드 공유"
          leftIcon={<SvgXml xml={shareXml} {...iconProps} />}
          onPress={() => void handleShare()}
          style={styles.action}
        />
      </View>

      {actionError !== null && (
        <Typography variant="caption" color="textDanger" align="center" accessibilityRole="alert">
          {actionError}
        </Typography>
      )}

      <View style={styles.warning}>
        <SvgXml
          xml={alertSmallXml}
          width={size.iconXs}
          height={size.iconXs}
          color={colors.textWarning}
        />
        <Typography variant="caption" color="textWarning" style={styles.flex}>
          이 화면을 벗어나면 코드를 다시 볼 수 없어요.
        </Typography>
      </View>
    </Card>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  card: { gap: spacing.sm, padding: spacing.xl },
  code: { paddingVertical: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm },
  action: { flex: 1 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgWarningSoft,
  },
  flex: { flex: 1 },
}));
