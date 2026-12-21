import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { NotificationsPage } from '@/pages/notifications';

// 사용자용 택배 상세 화면이 없어, 누른 알림의 택배는 홈 목록에서 찾아 보여 준다.
export default function NotificationsRoute() {
  const router = useRouter();
  const openParcel = useCallback(
    (parcelId: number) =>
      router.navigate({ pathname: '/', params: { parcelId: String(parcelId) } }),
    [router],
  );

  return <NotificationsPage onOpenParcel={openParcel} />;
}
