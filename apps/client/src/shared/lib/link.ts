import { Linking } from 'react-native';

/** 주소를 브라우저 등 기기의 앱으로 연다. 열지 못하면 false 를 돌려준다(던지지 않는다). */
export async function openLink(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
