import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

export interface FocusParcelParam {
  /** `/?parcelId=<택배 id>` — 알림을 눌러 들어온 택배. 숫자가 아니면 무시한다. */
  focusParcelId: number | undefined;
  /** 처리한 파라미터를 지워 다른 탭에 다녀오거나 다시 그려질 때 같은 알림을 또 처리하지 않게 한다. */
  clear: () => void;
}

/** 홈 경로의 `parcelId` 파라미터를 읽는다. 알림 화면·푸시가 이 파라미터로 홈에 택배를 보여 달라고 한다. */
export function useFocusParcelParam(): FocusParcelParam {
  const router = useRouter();
  const { parcelId } = useLocalSearchParams<{ parcelId?: string }>();
  const clear = useCallback(() => router.setParams({ parcelId: undefined }), [router]);

  return {
    focusParcelId: parcelId !== undefined && /^\d+$/.test(parcelId) ? Number(parcelId) : undefined,
    clear,
  };
}
