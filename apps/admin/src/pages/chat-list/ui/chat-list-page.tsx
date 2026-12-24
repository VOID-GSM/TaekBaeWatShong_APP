import { useMemo } from 'react';
import { ActivityIndicator, Pressable, SectionList, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ChatListItem, type ChatRoomSummary } from '@/entities/chat';
import { chevronRightXml } from '@/shared/assets/chevron-right';
import { useBottomScrollInset } from '@/shared/hooks';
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

import { useChatList } from '../model/use-chat-list';

export interface ChatListPageProps {
  onOpenRoom: (roomId: number) => void;
  /** 채팅 신고 화면으로 간다. 없으면(학생생활안전부가 아닌 계정) 들어가는 줄을 숨긴다. */
  onOpenReports?: () => void;
  /** 처리 전 채팅 신고 수. 아직 모르면 undefined. */
  receivedReportCount?: number;
}

interface ChatSection {
  key: 'requested' | 'active';
  title: string;
  data: ChatRoomSummary[];
}

/** 관리자 1:1 채팅 목록 (시안 A8). */
export function ChatListPage({
  onOpenRoom,
  onOpenReports,
  receivedReportCount = 0,
}: ChatListPageProps) {
  const styles = useStyles();
  const glass = useGlassHeader();
  const bottomInset = useBottomScrollInset();
  const { colors, size } = useTheme();
  const { requested, active, isPending, error, refetch } = useChatList();

  // 빈 섹션은 머리글까지 숨긴다.
  const sections = useMemo<ChatSection[]>(
    () =>
      [
        { key: 'requested' as const, title: '채팅 요청', data: requested },
        { key: 'active' as const, title: '진행 중', data: active },
      ].filter((section) => section.data.length > 0),
    [requested, active],
  );
  const isEmpty = sections.length === 0;

  const renderBody = () => {
    // 백그라운드 재조회가 실패해도 기존 목록이 있으면 목록을 우선 보여 준다.
    if (isEmpty && isPending) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={colors.textBrand} accessibilityLabel="채팅 목록 불러오는 중" />
        </View>
      );
    }

    if (isEmpty && error) {
      return (
        <View style={[styles.center, styles.message]}>
          <Typography variant="bodyMStrong" align="center" accessibilityRole="alert">
            채팅 목록을 불러오지 못했어요.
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
      <SectionList
        sections={sections}
        keyExtractor={(room) => String(room.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.content, glass.contentStyle, bottomInset.contentStyle]}
        scrollIndicatorInsets={bottomInset.scrollIndicatorInsets}
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, section.key === 'active' && styles.sectionGap]}>
            <Typography variant="sectionTitle" accessibilityRole="header" style={styles.flex}>
              {section.title}
            </Typography>
            {section.key === 'requested' && (
              <Badge
                tone="danger"
                label={String(section.data.length)}
                accessibilityLabel={`채팅 요청 ${section.data.length}건`}
              />
            )}
          </View>
        )}
        renderItem={({ item }) => <ChatListItem room={item} onPress={() => onOpenRoom(item.id)} />}
        ListEmptyComponent={<EmptyState style={styles.center} title="아직 채팅이 없어요" />}
      />
    );
  };

  return (
    <GlassScreen
      style={styles.screen}
      glass={glass}
      header={
        <View>
          <TopBar variant="title" title="1:1 채팅" />
          {/* 목록을 불러오지 못해도 신고는 확인할 수 있게 목록이 아니라 헤더에 둔다. */}
          {onOpenReports && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={
                receivedReportCount > 0
                  ? `채팅 신고, 처리 전 ${receivedReportCount}건`
                  : '채팅 신고'
              }
              onPress={onOpenReports}
              style={({ pressed }) => [styles.reports, pressed && styles.pressed]}
            >
              <Typography variant="bodyMStrong" style={styles.flex}>
                채팅 신고
              </Typography>
              {receivedReportCount > 0 && (
                <Badge tone="danger" label={`처리 전 ${receivedReportCount}`} />
              )}
              <SvgXml
                xml={chevronRightXml}
                width={size.iconXs}
                height={size.iconXs}
                color={colors.textTertiary}
              />
            </Pressable>
          )}
        </View>
      }
    >
      {renderBody()}
    </GlassScreen>
  );
}

const useStyles = makeStyles(({ colors, opacity, size, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  reports: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.xl,
  },
  pressed: { opacity: opacity.pressed },
  content: {
    flexGrow: 1,
    gap: spacing.smPlus,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionGap: { paddingTop: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { gap: spacing.sm, paddingHorizontal: spacing['2xl'] },
  retry: { marginTop: spacing.lg },
}));
