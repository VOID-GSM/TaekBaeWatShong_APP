import { ApiError, notificationQueries, useUpdateNotificationSettingMutation } from '@taekbae/api';
import { useQuery } from '@tanstack/react-query';
import { getPermissionsAsync } from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { isPushSupported, registerPushToken } from './push-token';

export interface PushPreference {
  /** 서버에 저장된 수신 여부(계정 단위). 조회 전에는 마지막 캐시, 그것도 없으면 true(서버 기본값) */
  enabled: boolean;
  /** 첫 조회 중. 이때는 스위치를 막는다. */
  isLoading: boolean;
  isUpdating: boolean;
  /** 설정을 불러오거나 바꾸지 못했을 때 보여 줄 문구 */
  error: string | null;
  /** 기기 설정에서 알림이 막혀 있는지(마지막 켜기 시도가 거부됐거나, 다시 물을 수 없게 거부된 상태). "설정 열기"를 보여 준다. */
  permissionDenied: boolean;
  /** 웹·시뮬레이터처럼 푸시를 받을 수 없는 기기. 스위치는 서버 설정만 바꾼다. */
  unsupported: boolean;
  setEnabled: (next: boolean) => void;
  /** 기기 설정의 이 앱 화면을 연다. */
  openSystemSettings: () => void;
}

export const PUSH_LOAD_ERROR_MESSAGE = '알림 설정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
export const PUSH_ENABLE_ERROR_MESSAGE = '푸시 알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.';
export const PUSH_SAVE_ERROR_MESSAGE = '알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 기기 토큰 등록(권한 확인 포함) 단계의 실패. 서버 설정 변경 실패와 문구를 나누려고 구분한다. */
class PushRegistrationError extends Error {}

/** 알림 권한이 거부돼 앱에서 다시 물을 수 없는지. 확인하지 못하면 false. */
async function isPermissionBlocked(): Promise<boolean> {
  try {
    const { granted, canAskAgain } = await getPermissionsAsync();
    return !granted && !canAskAgain;
  } catch {
    return false;
  }
}

function saveErrorMessage(error: unknown): string {
  // 서버가 준 사유(예: 409 "알림 설정을 저장하는 중입니다…")가 있으면 그대로, 없으면 일반 문구.
  return error instanceof ApiError && error.serverMessage
    ? error.serverMessage
    : PUSH_SAVE_ERROR_MESSAGE;
}

/**
 * 설정 화면의 "푸시 알림" 스위치. 수신 여부는 서버(`/notification/settings`)에 계정 단위로 저장된다.
 * - 켜기: 받을 수 있는 기기면 먼저 권한을 받고 토큰을 등록한다. 권한이 거부되면 서버 설정은 바꾸지 않는다.
 * - 끄기: 서버 설정만 바꾼다. 토큰은 그대로 둔다(서버가 보내지 않을 뿐이라 다시 켜면 바로 온다).
 */
export function usePushPreference(): PushPreference {
  const setting = useQuery(notificationQueries.settings());
  const { mutateAsync: updateSetting } = useUpdateNotificationSettingMutation();
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [unsupported, setUnsupported] = useState(() => !isPushSupported());
  // 연타해도 요청이 겹치지 않게 렌더를 기다리지 않고 막는다.
  const isUpdatingRef = useRef(false);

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
    async (next: boolean): Promise<void> => {
      if (next && !unsupported) {
        const registration = await registerPushToken().catch((cause: unknown) => {
          throw new PushRegistrationError('push token registration failed', { cause });
        });
        if (registration.status === 'denied') {
          setPermissionDenied(true);
          return;
        }
        if (registration.status === 'registered') setPermissionDenied(false);
        if (registration.status === 'unsupported') setUnsupported(true);
      }
      await updateSetting(next);
    },
    [unsupported, updateSetting],
  );

  const setEnabled = useCallback(
    (next: boolean) => {
      if (isUpdatingRef.current) return;
      isUpdatingRef.current = true;
      setIsUpdating(true);
      setUpdateError(null);

      update(next)
        .catch((reason: unknown) => {
          setUpdateError(
            reason instanceof PushRegistrationError
              ? PUSH_ENABLE_ERROR_MESSAGE
              : saveErrorMessage(reason),
          );
        })
        .finally(() => {
          isUpdatingRef.current = false;
          setIsUpdating(false);
        });
    },
    [update],
  );

  const openSystemSettings = useCallback(() => {
    Linking.openSettings().catch(() => {
      // 열지 못해도 할 수 있는 게 없다. 화면의 안내 문구로 충분하다.
    });
  }, []);

  return {
    enabled: setting.data?.pushEnabled ?? true,
    isLoading: setting.isLoading,
    isUpdating,
    // 받아 둔 값이 있으면 재조회 실패는 알리지 않는다 — 그 값으로 계속 쓸 수 있다.
    error: updateError ?? (setting.isLoadingError ? PUSH_LOAD_ERROR_MESSAGE : null),
    permissionDenied,
    unsupported,
    setEnabled,
    openSystemSettings,
  };
}
