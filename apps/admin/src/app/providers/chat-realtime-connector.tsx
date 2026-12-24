import { createChatRealtimeConnection } from '@taekbae/api';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { readAdminAccessToken, useAdminAuthStore } from '@/features/auth';

/** iOS 는 제어 센터를 내리는 동안에도 'inactive' 가 되므로, 백그라운드로 갔을 때만 연결을 닫는다. */
function isForeground(status: AppStateStatus | string | null | undefined): boolean {
  return status !== 'background';
}

/**
 * 로그인해 있고 앱이 화면에 있는 동안 채팅 실시간 연결(STOMP)을 유지한다.
 * 백그라운드에서는 닫는다 — 그동안 새 메시지는 서버가 푸시로 알리고, 돌아오면 다시 연결하며 목록을 다시 받는다.
 */
export function ChatRealtimeConnector(): null {
  const isLoggedIn = useAdminAuthStore((state) => state.user !== null);
  const [isActive, setIsActive] = useState(() => isForeground(AppState.currentState));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) =>
      setIsActive(isForeground(status)),
    );
    return () => subscription.remove();
  }, []);

  const queryClient = useQueryClient();
  const enabled = isLoggedIn && isActive;

  useEffect(() => {
    // 주소가 없으면 연결하지 않는다 — 채팅은 폴링으로 동작한다.
    const url = process.env.EXPO_PUBLIC_WS_URL?.trim();
    if (!enabled || !url) return;
    const connection = createChatRealtimeConnection({
      url,
      getAccessToken: readAdminAccessToken,
      queryClient,
    });
    connection.start();
    return () => {
      void connection.stop();
    };
  }, [enabled, queryClient]);

  return null;
}
