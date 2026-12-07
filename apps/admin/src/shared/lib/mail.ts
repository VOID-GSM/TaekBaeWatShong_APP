import { Linking } from 'react-native';

export interface MailOptions {
  to: string;
  subject?: string;
  body?: string;
}

/** 받는 사람·제목·본문을 채운 mailto 주소를 만든다. */
export function buildMailtoUrl({ to, subject, body }: MailOptions): string {
  const query = [
    subject ? `subject=${encodeURIComponent(subject)}` : null,
    body ? `body=${encodeURIComponent(body)}` : null,
  ]
    .filter((part) => part !== null)
    .join('&');
  return query ? `mailto:${to}?${query}` : `mailto:${to}`;
}

/**
 * 메일 앱을 열어 새 메일을 쓰게 한다. 메일 앱이 없거나 열지 못하면 false 를 돌려준다(던지지 않는다).
 * iOS 는 `canOpenURL` 에 쓸 스킴을 Info.plist 에 선언해야 해서, 묻지 않고 바로 열어 본다.
 */
export async function openMail(options: MailOptions): Promise<boolean> {
  try {
    await Linking.openURL(buildMailtoUrl(options));
    return true;
  } catch {
    return false;
  }
}
