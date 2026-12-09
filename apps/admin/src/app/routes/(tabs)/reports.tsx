import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { LostReport } from '@/entities/lost-report';
import { StaffOnly } from '@/features/auth';
import { useStartReportChat } from '@/features/start-report-chat';
import { LostReportsPage } from '@/pages/lost-reports';

export default function ReportsRoute() {
  return (
    <StaffOnly>
      <LostReportsRoute />
    </StaffOnly>
  );
}

function LostReportsRoute() {
  const router = useRouter();
  const { start, error } = useStartReportChat();
  const [openingReportId, setOpeningReportId] = useState<number | null>(null);

  const openChat = async (report: LostReport) => {
    if (openingReportId !== null) return;
    setOpeningReportId(report.id);
    try {
      const roomId = await start(report);
      // withAnchor: chats 스택에 목록(initialRouteName)을 먼저 깔고 채팅방을 올린다.
      // 없으면 스택에 채팅방만 남아, 채팅 탭을 다시 눌러도 목록을 열 수 없다.
      router.push(
        {
          pathname: '/chats/[roomId]',
          params: { roomId: String(roomId), reportId: String(report.id) },
        },
        { withAnchor: true },
      );
    } catch {
      // 실패 문구는 useStartReportChat 의 error 로 목록 위에 보여 준다.
    } finally {
      setOpeningReportId(null);
    }
  };

  return (
    <LostReportsPage
      onOpenChat={(report) => void openChat(report)}
      openingChatReportId={openingReportId}
      chatError={error?.message ?? null}
    />
  );
}
