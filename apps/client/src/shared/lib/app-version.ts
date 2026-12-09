import Constants from 'expo-constants';

const UNKNOWN_VERSION = '알 수 없음';

/** app.config 의 `version`(예: '1.0.0'). 읽을 수 없으면 '알 수 없음'. */
export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? UNKNOWN_VERSION;
}
