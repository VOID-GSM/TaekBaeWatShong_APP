/**
 * Apple 로그인 버튼 노출 여부. 서버 준비(`APPLE_*` 환경 변수, DB 마이그레이션, Services ID Return URL 등록)가 끝난
 * 환경에서만 `EXPO_PUBLIC_APPLE_LOGIN_ENABLED=true` 로 켠다. 값은 eas.json 프로필 env 로 넣고, OTA 도 같은 값을 쓴다.
 * develop·main 머지가 곧 OTA 배포라, 준비 전에 동작하지 않는 버튼이 나가지 않게 기본은 끈다.
 */
export function isAppleLoginEnabled(): boolean {
  return process.env.EXPO_PUBLIC_APPLE_LOGIN_ENABLED === 'true';
}
