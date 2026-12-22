import {
  AuthError,
  buildOAuthLoginUrl,
  type OAuthProvider,
  resolveApiBaseUrl,
  resolveAppScheme,
} from '@taekbae/api';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { toAdminLoginErrorMessage } from '../model/login-error';

export const OAUTH_REDIRECT_PATH = 'oauth2/redirect';

const PRODUCTION_SCHEME = 'taekbaewatshong-admin';

/** 백엔드의 ADMIN_OAUTH2_REDIRECT_URI 와 정확히 같아야 한다. scheme 은 빌드 variant 별로 다르다(app.config). */
function getOAuthRedirectUri(): string {
  const scheme = resolveAppScheme(Constants.expoConfig?.scheme, PRODUCTION_SCHEME);
  return `${scheme}://${OAUTH_REDIRECT_PATH}`;
}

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
  const result = await WebBrowser.openAuthSessionAsync(loginUrl, getOAuthRedirectUri());

  if (result.type !== 'success') {
    return null;
  }

  const { code, error, errorCode } = Linking.parse(result.url).queryParams ?? {};

  if ((typeof error === 'string' && error) || (typeof errorCode === 'string' && errorCode)) {
    throw new AuthError(
      toAdminLoginErrorMessage(
        {
          error: typeof error === 'string' ? error : undefined,
          errorCode: typeof errorCode === 'string' ? errorCode : undefined,
        },
        provider,
      ),
    );
  }

  if (typeof code !== 'string' || !code) {
    throw new AuthError('로그인 콜백에 인증 코드가 없습니다.');
  }

  return code;
}
