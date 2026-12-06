import * as SecureStore from 'expo-secure-store';

/**
 * 사용자가 동의한 약관 버전. 서버에 동의 API 가 없어 기기에 사용자별로 둔다.
 * 로그아웃해도 지우지 않는다 — 같은 계정으로 다시 로그인하면 묻지 않는다.
 */
function storageKey(userId: number): string {
  return `taekbaewatshong.terms.agreedVersion.${userId}`;
}

export async function readAgreedTermsVersion(userId: number): Promise<string | null> {
  return SecureStore.getItemAsync(storageKey(userId));
}

export async function storeAgreedTermsVersion(userId: number, version: string): Promise<void> {
  await SecureStore.setItemAsync(storageKey(userId), version);
}
