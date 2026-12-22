import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 예전 버전이 이 기기에 저장해 둔 수령 QR 을 지운다.
 * 예전에는 택배기사 QR(`POST /qr`)을 한 번 발급해 `pickup-qr/{userId}` 에 두고 계속 썼다.
 * 지금은 화면을 열 때마다 `POST /parcel/claim-qr` 로 새로 받으므로 남은 값은 쓰지 않는다.
 */
export async function removeLegacyPickupQr(userId: number): Promise<void> {
  await AsyncStorage.removeItem(`pickup-qr/${userId}`);
}
