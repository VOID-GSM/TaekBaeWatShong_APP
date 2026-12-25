import { chatQueries } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import {
  CHAT_REPORT_TABS,
  ChatReportCard,
  type ChatReportStatus,
  formatChatUser,
} from '@/entities/chat-report';
import { ProcessChatReportActions, useProcessChatReport } from '@/features/process-chat-report';
import { useBottomScrollInset, useGoBack, useNow } from '@/shared/hooks';
import {
  EmptyState,
  GlassScreen,
  makeStyles,
  SectionStatus,
  SegmentedControl,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

/** 24시간 경과 표시를 갱신하는 간격 */
const NOW_INTERVAL_MS = 60_000;

const EMPTY_MESSAGE: Record<ChatReportStatus, string> = {
  RECEIVED: '처리할 채팅 신고가 없어요.',
  RESOLVED: '처리 완료한 채팅 신고가 없어요.',
  REJECTED: '기각한 채팅 신고가 없어요.',
};

/** 채팅 신고 확인·처리 — 채팅 탭 목록 위 "채팅 신고"에서 들어온다. 시안 없음 — 디자인 미대조. */
export function ChatReportsPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const now = useNow(NOW_INTERVAL_MS);
  const [status, setStatus] = useState<ChatReportStatus>('RECEIVED');
  const { data: reports, error, refetch } = useQuery(chatQueries.reports());
  const { process, processingId, error: processError } = useProcessChatReport();

  // isRefetching 은 백그라운드 재조회에도 true 라, 사용자가 당겼을 때만 스피너를 보여 주려고 따로 둔다.
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const onPullRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const tabs = CHAT_REPORT_TABS.map(({ value, label }) => {
    const count = reports?.filter((report) => report.status === value).length;
    return { value, label: count ? `${label} ${count}` : label };
  });

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<TopBar title="채팅 신고" onBack={goBack} />}
    >
      <FlatList
        testID="chat-reports-list"
        data={reports?.filter((report) => report.status === status) ?? []}
        keyExtractor={(report) => String(report.id)}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.textBrand}
            colors={[colors.textBrand]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Typography variant="caption" color="textSecondary">
              접수된 신고는 24시간 안에 확인해 주세요.
            </Typography>
            <SegmentedControl options={tabs} value={status} onChange={setStatus} />
            {processError !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                {processError}
              </Typography>
            )}
            {/* 받아 둔 목록이 있으면 재조회가 실패해도 목록을 유지하고 한 줄로만 알린다. */}
            {reports !== undefined && error !== null && (
              <Typography variant="caption" color="textDanger" accessibilityRole="alert">
                최신 신고를 불러오지 못했어요. 당겨서 다시 시도해 주세요.
              </Typography>
            )}
          </View>
        }
        ListEmptyComponent={
          reports === undefined ? (
            <SectionStatus
              subject="채팅 신고"
              errorMessage={error?.message}
              onRetry={() => void refetch()}
            />
          ) : (
            <EmptyState title={EMPTY_MESSAGE[status]} />
          )
        }
        renderItem={({ item }) => (
          <ChatReportCard
            report={item}
            now={now}
            action={
              item.status === 'RECEIVED' && (
                <ProcessChatReportActions
                  subject={`${formatChatUser(item.message.sender)} 메시지 신고`}
                  messageHidden={item.message.hidden}
                  loading={processingId === item.id}
                  disabled={processingId !== null}
                  onProcess={(action) => void process(item.id, action)}
                />
              )
            }
          />
        )}
      />
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  header: { gap: spacing.md },
}));
