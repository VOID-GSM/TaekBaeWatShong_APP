import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type ListRenderItem,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';

import {
  NotificationItem,
  type ParcelNotification,
  useNotificationList,
} from '@/entities/notification';
import { useDeleteNotifications } from '@/features/delete-notification';
import { useReadAllNotifications, useReadNotification } from '@/features/read-notification';
import { useBottomScrollInset, useGoBack } from '@/shared/hooks';
import {
  Badge,
  Button,
  EmptyState,
  GlassScreen,
  makeStyles,
  TopBar,
  Typography,
  useGlassHeader,
  useTheme,
} from '@/shared/ui';

/** 내 알림 목록 — 홈의 알림 버튼에서 들어온다. 시안이 없어 사용자 앱 알림 화면과 같게 구성했다 — 디자인 미대조. */
export function NotificationsPage() {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const goBack = useGoBack();
  const { colors } = useTheme();
  const {
    notifications,
    unreadCount,
    isPending,
    error,
    refetch,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    refetchOnFocus,
    isPullRefreshing,
    pullRefreshError: refreshError,
    pullRefresh,
  } = useNotificationList();
  const readNotification = useReadNotification();
  const readAll = useReadAllNotifications();
  const deletion = useDeleteNotifications();
  const deleteOne = deletion.deleteOne;
  const onDeleteItem = useCallback(
    (notification: ParcelNotification) => void deleteOne(notification),
    [deleteOne],
  );
  const actionError = readAll.error
    ? '모두 읽음 처리하지 못했어요.'
    : deletion.error
      ? '알림을 지우지 못했어요.'
      : null;
  const now = useMinuteClock();

  useFocusEffect(refetchOnFocus);

  // 읽은 알림은 눌러도 할 일이 없어 버튼으로 만들지 않는다.
  const renderItem = useCallback<ListRenderItem<ParcelNotification>>(
    ({ item }) => (
      <NotificationItem
        notification={item}
        now={now}
        onDelete={onDeleteItem}
        onPress={item.isRead ? undefined : readNotification}
      />
    ),
    [now, readNotification, onDeleteItem],
  );

  const renderBody = () => {
    if (isPending) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textBrand} accessibilityLabel="알림을 불러오는 중" />
        </View>
      );
    }

    // 재조회가 실패해도 react-query 는 받아 둔 페이지를 유지한다 — 목록이 있으면 목록을 우선 보여준다.
    if (notifications.length === 0 && error !== null) {
      return (
        <View style={[styles.center, styles.message]}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            알림을 불러오지 못했어요.
          </Typography>
          <Typography color="textSecondary" align="center">
            {error.message}
          </Typography>
          <Button
            variant="brand"
            label="다시 시도"
            onPress={() => void refetch()}
            style={styles.retry}
          />
        </View>
      );
    }

    return (
      <FlatList
        testID="notifications-list"
        data={notifications}
        keyExtractor={(notification) => String(notification.id)}
        renderItem={renderItem}
        // 기준 시각이 바뀌면 데이터가 같아도 행을 다시 그려 상대 시각을 갱신한다.
        extraData={now}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        onEndReached={() => {
          // 다음 페이지가 실패했으면 자동으로 다시 부르지 않는다 — footer 의 다시 시도로만 재요청한다.
          if (!isFetchNextPageError) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => void pullRefresh()}
            tintColor={colors.textBrand}
            colors={[colors.textBrand]}
          />
        }
        ListHeaderComponent={
          refreshError !== null || notifications.length > 0 ? (
            <View style={styles.header}>
              {refreshError !== null && (
                <View style={styles.refreshError} accessibilityRole="alert">
                  <Typography variant="caption" color="textDanger">
                    새로고침하지 못했어요.
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {refreshError.message}
                  </Typography>
                </View>
              )}
              {actionError !== null && (
                <Typography
                  variant="caption"
                  color="textDanger"
                  accessibilityRole="alert"
                  style={styles.actionError}
                >
                  {actionError}
                </Typography>
              )}
              <View style={styles.summary}>
                {unreadCount > 0 && <Badge label={`안 읽은 알림 ${unreadCount}개`} />}
                <View style={styles.flex} />
                {unreadCount > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: readAll.isPending }}
                    disabled={readAll.isPending}
                    onPress={readAll.readAll}
                    hitSlop={8}
                  >
                    <Typography variant="bodyMStrong" color="textBrand">
                      모두 읽음
                    </Typography>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="알림 모두 삭제"
                  accessibilityState={{ disabled: deletion.isPending }}
                  disabled={deletion.isPending}
                  onPress={() => void deletion.deleteAll()}
                  hitSlop={8}
                >
                  <Typography variant="bodyMStrong" color="textSecondary">
                    모두 삭제
                  </Typography>
                </Pressable>
              </View>
            </View>
          ) : undefined
        }
        ListEmptyComponent={<EmptyState style={styles.empty} title="아직 받은 알림이 없어요." />}
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={styles.footer}>
              <ActivityIndicator
                size="small"
                color={colors.textBrand}
                accessibilityLabel="알림을 더 불러오는 중"
              />
            </View>
          ) : isFetchNextPageError ? (
            <View style={styles.footer}>
              <Typography color="textSecondary" align="center">
                더 불러오지 못했어요
              </Typography>
              <Button
                variant="soft"
                size="small"
                label="다시 시도"
                accessibilityLabel="알림 더 불러오기 다시 시도"
                onPress={fetchNextPage}
                style={styles.footerRetry}
              />
            </View>
          ) : undefined
        }
      />
    );
  };

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={<TopBar title="알림" onBack={goBack} />}
    >
      {renderBody()}
    </GlassScreen>
  );
}

/** 알림 시각을 상대 시각('방금 전', '5분 전')으로 그릴 기준 시각. 화면이 보이는 동안 1분마다, 다시 보일 때 바로 갱신한다. */
function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      const timer = setInterval(() => setNow(new Date()), CLOCK_INTERVAL_MS);
      return () => clearInterval(timer);
    }, []),
  );
  return now;
}

const CLOCK_INTERVAL_MS = 60_000;

const useStyles = makeStyles(({ colors, radius, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  content: {
    flexGrow: 1,
    gap: spacing.xs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  header: { gap: spacing.md },
  refreshError: {
    gap: spacing['2xs'],
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgDangerSoft,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  actionError: { paddingHorizontal: spacing.md },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  footerRetry: { alignSelf: 'center' },
}));
