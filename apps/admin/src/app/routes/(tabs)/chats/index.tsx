import { useRouter } from 'expo-router';

import { useReceivedChatReportCount } from '@/entities/chat-report';
import { useIsVoidTeamAdmin } from '@/features/auth';
import { ChatListPage } from '@/pages/chat-list';

export default function ChatListRoute() {
  const router = useRouter();
  // 채팅 신고는 학생생활안전부만 볼 수 있다. VOID 팀 계정은 메뉴를 숨기고 조회도 보내지 않는다(서버 403).
  const isVoidTeam = useIsVoidTeamAdmin();
  const receivedReportCount = useReceivedChatReportCount({ enabled: !isVoidTeam });

  return (
    <ChatListPage
      onOpenRoom={(roomId) =>
        router.push({ pathname: '/chats/[roomId]', params: { roomId: String(roomId) } })
      }
      onOpenReports={isVoidTeam ? undefined : () => router.push('/chats/reports')}
      receivedReportCount={receivedReportCount}
    />
  );
}
