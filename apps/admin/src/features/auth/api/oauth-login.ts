import { AuthError, buildOAuthLoginUrl, type OAuthProvider, resolveApiBaseUrl } from '@taekbae/api';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { toAdminLoginErrorMessage } from '../model/login-error';

export const OAUTH_REDIRECT_PATH = 'oauth2/redirect';

/** app.config 의 scheme 이 빌드 variant 별로 다르다(dev·preview·production). 읽을 수 없으면 production 값. */
const configScheme = Constants.expoConfig?.scheme;
const APP_SCHEME =
  (Array.isArray(configScheme) ? configScheme[0] : configScheme) ?? 'taekbaewatshong-admin';

// 백엔드의 ADMIN_OAUTH2_REDIRECT_URI 와 정확히 같아야 한다.
const OAUTH_REDIRECT_URI = `${APP_SCHEME}://${OAUTH_REDIRECT_PATH}`;

export interface OAuthCodeRequestOptions {
  /** 정규화된 초대 코드. 비어 있으면 보내지 않는다. */
  inviteCode?: string;
}

export async function requestOAuthCode(
  provider: OAuthProvider,
  options: OAuthCodeRequestOptions = {},
): Promise<string | null> {
  const loginUrl = buildOAuthLoginUrl(resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL), {
    audience: 'admin',
    provider,
    inviteCode: options.inviteCode,
  });
  const result = await WebBrowser.openAuthSessionAsync(loginUrl, OAUTH_REDIRECT_URI);

  if (result.type !== 'success') {
    return null;
  }

  const { code, error } = Linking.parse(result.url).queryParams ?? {};

  if (typeof error === 'string' && error) {
    throw new AuthError(toAdminLoginErrorMessage(error));
  }

  if (typeof code !== 'string' || !code) {
    throw new AuthError('로그인 콜백에 인증 코드가 없습니다.');
  }

  return code;
}
