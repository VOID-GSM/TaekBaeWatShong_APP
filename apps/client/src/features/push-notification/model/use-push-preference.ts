import { getPermissionsAsync } from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { loadPushPreference, savePushPreference, usePushPreferenceStore } from './push-preference';
import { isPushSupported, registerPushToken, unregisterPushToken } from './push-token';

export type PushPreferenceUpdate =
  { status: 'enabled' } | { status: 'disabled' } | { status: 'denied' } | { status: 'unsupported' };

export interface PushPreference {
  /** 저장값. 기본 true 이고, 저장값을 읽기 전에도 true */
  enabled: boolean;
  isUpdating: boolean;
  /** 켜기·끄기 요청이 실패했을 때 보여 줄 문구 */
  error: string | null;
  /** 기기 설정에서 알림이 막혀 있는지(마지막 켜기 시도가 거부됐거나, 다시 물을 수 없게 거부된 상태). "설정 열기"를 보여 준다. */
  permissionDenied: boolean;
  /** 웹·시뮬레이터처럼 푸시를 받을 수 없는 기기 */
  unsupported: boolean;
  setEnabled: (next: boolean) => void;
  /** 기기 설정의 이 앱 화면을 연다. */
  openSystemSettings: () => void;
}

export interface UsePushPreferenceOptions {
  /** 끌 때 서버에서 토큰을 지우는 데 쓴다. 로그아웃 상태거나 만료됐으면 null 또는 던짐 — 그때는 저장값만 바꾼다. */
  getAccessToken: () => Promise<string | null>;
}

export const PUSH_ENABLE_ERROR_MESSAGE = '푸시 알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.';
export const PUSH_DISABLE_ERROR_MESSAGE =
  '서버에 알림 해제를 알리지 못했어요. 알림이 계속 오면 다시 켰다가 꺼 주세요.';
export const PUSH_SAVE_ERROR_MESSAGE = '알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 끄기에서 서버 요청 전, 기기 저장부터 실패했음을 구분한다 — 이때는 서버에 아무것도 보내지 않았다. */
class PushPreferenceSaveError extends Error {}

/** 알림 권한이 거부돼 앱에서 다시 물을 수 없는지. 확인하지 못하면 false. */
async function isPermissionBlocked(): Promise<boolean> {
  try {
    const { granted, canAskAgain } = await getPermissionsAsync();
    return !granted && !canAskAgain;
  } catch {
    return false;
  }
}

/**
 * 설정 화면의 "푸시 알림" 스위치. 끄면 서버에서 이 기기의 토큰을 지우고, 켜면 다시 등록한다.
 * 설정값은 기기에 저장해 다음 로그인 때도 지킨다(`registerPushTokenIfEnabled`).
 */
export function usePushPreference({ getAccessToken }: UsePushPreferenceOptions): PushPreference {
  const enabled = usePushPreferenceStore((state) => state.enabled);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [unsupported, setUnsupported] = useState(() => !isPushSupported());
  // 연타해도 요청이 겹치지 않게 렌더를 기다리지 않고 막는다.
  const isUpdatingRef = useRef(false);

  useEffect(() => {
    void loadPushPreference();
  }, []);

  // 기기 설정에서 알림을 막았는지 확인한다. 설정 앱에 다녀오면 다시 확인한다.
  useEffect(() => {
    if (unsupported) return;
    let active = true;
    const check = () => {
      void isPermissionBlocked().then((blocked) => {
        if (active) setPermissionDenied(blocked);
      });
    };
    check();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') check();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [unsupported]);

  const update = useCallback(
    async (next: boolean): Promise<PushPreferenceUpdate> => {
      if (!next) {
        // 서버 요청이 실패해도 끈 상태로 둔다 — 다음 로그인 때 다시 등록하지 않는다.
        await savePushPreference(false).catch((cause: unknown) => {
          // 저장도 서버 해제도 안 됐으니 켜진 상태로 되돌려, 화면과 실제(알림이 계속 옴)를 맞춘다.
          usePushPreferenceStore.setState({ enabled: true });
          throw new PushPreferenceSaveError('push preference save failed', { cause });
        });
        const accessToken = await getAccessToken().catch(() => null);
        if (accessToken !== null) await unregisterPushToken(accessToken);
        return { status: 'disabled' };
      }

      const registration = await registerPushToken();
      if (registration.status === 'registered') {
        await savePushPreference(true);
        return { status: 'enabled' };
      }
      await savePushPreference(false);
      return { status: registration.status };
    },
    [getAccessToken],
  );

  const setEnabled = useCallback(
    (next: boolean) => {
      if (isUpdatingRef.current || unsupported) return;
      isUpdatingRef.current = true;
      setIsUpdating(true);
      setError(null);

      update(next)
        .then((result) => {
          if (result.status === 'enabled') setPermissionDenied(false);
          if (result.status === 'denied') setPermissionDenied(true);
          if (result.status === 'unsupported') setUnsupported(true);
        })
        .catch((reason: unknown) => {
          if (reason instanceof PushPreferenceSaveError) setError(PUSH_SAVE_ERROR_MESSAGE);
          else setError(next ? PUSH_ENABLE_ERROR_MESSAGE : PUSH_DISABLE_ERROR_MESSAGE);
        })
        .finally(() => {
          isUpdatingRef.current = false;
          setIsUpdating(false);
        });
    },
    [unsupported, update],
  );

  const openSystemSettings = useCallback(() => {
    Linking.openSettings().catch(() => {
      // 열지 못해도 할 수 있는 게 없다. 화면의 안내 문구로 충분하다.
    });
  }, []);

  return {
    enabled,
    isUpdating,
    error,
    permissionDenied,
    unsupported,
    setEnabled,
    openSystemSettings,
  };
}
