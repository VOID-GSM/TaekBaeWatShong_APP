import * as SecureStore from 'expo-secure-store';

/**
 * 사용자가 동의한 약관 버전. 서버에 동의 API 가 없어 기기에 사용자별로 둔다.
 * 로그아웃해도 지우지 않는다 — 같은 계정으로 다시 로그인하면 묻지 않는다.
 */
function storageKey(userId: number): string {
  return `taekbaewatshong.terms.agreedVersion.${userId}`;
}

function chatbotStorageKey(userId: number): string {
  return `taekbaewatshong.terms.chatbotAgreedVersion.${userId}`;
}

export async function readAgreedTermsVersion(userId: number): Promise<string | null> {
  return SecureStore.getItemAsync(storageKey(userId));
}

export async function storeAgreedTermsVersion(userId: number, version: string): Promise<void> {
  await SecureStore.setItemAsync(storageKey(userId), version);
}

/** 챗봇 선택 동의. 필수 약관과 따로 저장한다. */
export async function readChatbotConsentVersion(userId: number): Promise<string | null> {
  return SecureStore.getItemAsync(chatbotStorageKey(userId));
}

export async function storeChatbotConsentVersion(userId: number, version: string): Promise<void> {
  await SecureStore.setItemAsync(chatbotStorageKey(userId), version);
}

export async function removeChatbotConsentVersion(userId: number): Promise<void> {
  await SecureStore.deleteItemAsync(chatbotStorageKey(userId));
}
