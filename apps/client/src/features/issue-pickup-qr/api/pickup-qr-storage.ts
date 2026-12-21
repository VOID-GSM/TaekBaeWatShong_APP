import AsyncStorage from '@react-native-async-storage/async-storage';
import { type DriverQr, driverQrSchema } from '@taekbae/types';
import { queryOptions } from '@tanstack/react-query';

/**
 * 이 기기에 저장한 내 수령 QR (사용자별).
 * 서버는 발급한 QR 을 다시 돌려주지 않아, 한 번 발급한 QR 을 저장해 두고 계속 보여 준다 — 계정당 하나.
 * QR 이미지(data URL)가 secure-store 한도(약 2KB)를 넘어 AsyncStorage 에 둔다.
 */
function storageKey(userId: number): string {
  return `pickup-qr/${userId}`;
}

export async function loadPickupQr(userId: number): Promise<DriverQr | null> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  if (!raw) return null;
  try {
    return driverQrSchema.parse(JSON.parse(raw));
  } catch {
    // 형식이 바뀌었거나 깨진 값이면 버리고 새로 발급받게 한다.
    await AsyncStorage.removeItem(storageKey(userId));
    return null;
  }
}

export async function savePickupQr(userId: number, qr: DriverQr): Promise<void> {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(qr));
}

export const pickupQrQuery = (userId: number) =>
  queryOptions({
    queryKey: ['pickup-qr', userId] as const,
    queryFn: () => loadPickupQr(userId),
    staleTime: Infinity,
    gcTime: Infinity,
  });
