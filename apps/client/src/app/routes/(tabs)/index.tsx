import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { HomePage } from '@/pages/home';

/** `/?parcelId=<택배 id>` — 알림을 눌러 들어오면 홈 목록에서 그 택배를 찾아 보여 준다. */
export default function HomeRoute() {
  const router = useRouter();
  const { parcelId } = useLocalSearchParams<{ parcelId?: string }>();
  const focusParcelId =
    parcelId !== undefined && /^\d+$/.test(parcelId) ? Number(parcelId) : undefined;
  // 처리한 파라미터를 지워 다른 탭에 다녀오거나 다시 그려질 때 같은 알림을 또 처리하지 않게 한다.
  const clearParcelId = useCallback(() => router.setParams({ parcelId: undefined }), [router]);

  return <HomePage focusParcelId={focusParcelId} onFocusParcelHandled={clearParcelId} />;
}
