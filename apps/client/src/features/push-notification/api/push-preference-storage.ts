import * as SecureStore from 'expo-secure-store';

/** 이 기기에서 푸시 알림을 받을지. 계정이 아니라 기기 설정이라 로그아웃해도 남긴다. */
const PUSH_ENABLED_STORAGE_KEY = 'taekbaewatshong.push.enabled';

/** 저장값이 없으면(처음 설치) 받는 것으로 본다. 저장소를 읽지 못하면 던진다. */
export async function readPushEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(PUSH_ENABLED_STORAGE_KEY)) !== 'false';
}

export async function storePushEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(PUSH_ENABLED_STORAGE_KEY, String(enabled));
}
