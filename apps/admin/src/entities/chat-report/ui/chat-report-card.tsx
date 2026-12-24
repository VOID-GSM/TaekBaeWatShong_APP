import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Badge, type BadgeProps, Card, makeStyles, Typography } from '@/shared/ui';

import { formatChatReportTime, formatChatUser, formatProcessed } from '../lib/format';
import { type ChatReport, isChatReportOverdue } from '../model/chat-report';

const STATUS_BADGE: Partial<Record<string, Pick<BadgeProps, 'label' | 'tone'>>> = {
  RECEIVED: { label: '처리 전', tone: 'brand' },
  RESOLVED: { label: '처리 완료', tone: 'success' },
  REJECTED: { label: '기각', tone: 'neutral' },
};

export interface ChatReportCardProps {
  report: ChatReport;
  /** 24시간 경과를 판단할 기준 시각 */
  now: Date;
  /** 카드 맨 아래 버튼 자리. 처리·기각 같은 사용자 행동은 바깥 계층이 넣는다. */
  action?: ReactNode;
}

/** 채팅 신고 한 건. 시안 없음 — 분실 신고 카드 기준, 디자인 미대조. */
export function ChatReportCard({ report, now, action }: ChatReportCardProps) {
  const styles = useStyles();
  const badge = isChatReportOverdue(report, now)
    ? ({ label: '24시간 지남', tone: 'danger' } as const)
    : STATUS_BADGE[report.status];
  const processed = formatProcessed(report);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Typography variant="headingH2" style={styles.flex}>
          {report.reasonDescription}
        </Typography>
        {badge && <Badge {...badge} />}
      </View>

      <View style={styles.box}>
        <View style={styles.header}>
          <Typography variant="micro" color="textTertiary" style={styles.flex}>
            신고된 메시지 · {formatChatReportTime(report.message.createdAt)}
          </Typography>
          {report.message.hidden && <Badge size="s" tone="neutral" label="숨김" />}
        </View>
        <Typography variant="bodyMStrong">{formatChatUser(report.message.sender)}</Typography>
        <Typography selectable>{report.message.content}</Typography>
      </View>

      {report.detail ? <Typography color="textSecondary">{report.detail}</Typography> : null}

      <View style={styles.meta}>
        <Typography variant="caption" color="textSecondary">
          신고자 {formatChatUser(report.reporter)}
        </Typography>
        <Typography variant="caption" color="textSecondary">
          접수 {formatChatReportTime(report.createdAt)}
        </Typography>
        {processed !== null && (
          <Typography variant="caption" color="textSecondary">
            {processed}
          </Typography>
        )}
      </View>

      {action}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  box: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgNeutralSoft,
  },
  meta: { gap: spacing['2xs'] },
}));
