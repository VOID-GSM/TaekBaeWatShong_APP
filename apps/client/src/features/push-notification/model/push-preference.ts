import { create } from 'zustand';

import { readPushEnabled, storePushEnabled } from '../api/push-preference-storage';
import { type PushTokenRegistration, registerPushToken } from './push-token';

interface PushPreferenceState {
  /** 이 기기에서 푸시 알림을 받을지. 저장값을 읽기 전에도 기본값(true)으로 둔다. */
  enabled: boolean;
}

export const usePushPreferenceStore = create<PushPreferenceState>(() => ({ enabled: true }));

/** 저장값을 바꾼 횟수. 저장소를 읽는 사이 사용자가 설정을 바꿨으면 늦게 읽은 값으로 덮어쓰지 않는다. */
let writeCount = 0;

/**
 * 저장된 설정을 읽어 스토어에 반영하고 돌려준다.
 * 저장소를 읽지 못하면 받는 것으로 본다 — 설정 전과 같은 동작이고, 사용자가 화면에서 다시 끌 수 있다.
 */
export async function loadPushPreference(): Promise<boolean> {
  const startedAt = writeCount;
  let enabled = true;
  try {
    enabled = await readPushEnabled();
  } catch {
    // 기본값을 쓴다.
  }
  if (writeCount !== startedAt) return usePushPreferenceStore.getState().enabled;
  usePushPreferenceStore.setState({ enabled });
  return enabled;
}

/** 설정을 바꾼다. 화면은 바로 바뀌고, 저장에 실패하면 던진다(메모리의 값은 그대로 둔다). */
export async function savePushPreference(enabled: boolean): Promise<void> {
  writeCount += 1;
  usePushPreferenceStore.setState({ enabled });
  await storePushEnabled(enabled);
}

/**
 * 사용자가 알림을 끄지 않았으면 이 기기의 푸시 토큰을 서버에 등록한다. 로그인·세션 복원 때 부른다.
 * 네트워크·서버 오류는 `registerPushToken` 처럼 던진다.
 */
export async function registerPushTokenIfEnabled(): Promise<
  PushTokenRegistration | { status: 'disabled' }
> {
  if (!(await loadPushPreference())) return { status: 'disabled' };
  return registerPushToken();
}
