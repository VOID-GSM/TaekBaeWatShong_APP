import type { ExpoConfig } from 'expo/config';

const IS_DEV = process.env.APP_VARIANT === 'development';
const IS_PREVIEW = process.env.APP_VARIANT === 'preview';
/**
 * 빌드 variant 별로 다른 앱을 한 기기에 같이 깔 수 있게 식별자를 분리한다.
 * 출시용은 App Store Connect·Play Console 에 만든 앱과 같아야 하며, 출시한 뒤에는 바꿀 수 없다.
 * `com.taekbaewatshong.admin` 은 서버 Apple 로그인의 Services ID 가 쓰고 있어 App ID 로 등록할 수 없다.
 */
const bundleId = IS_DEV
  ? 'kr.hs.gsm.taekbaewatshong.admin.dev'
  : IS_PREVIEW
    ? 'kr.hs.gsm.taekbaewatshong.admin.preview'
    : 'com.taekbaewatshong.manager';

/**
 * 딥링크 scheme 은 바라보는 서버별로 나눈다. 서버는 리다이렉트 URI 를 앱마다 하나만 갖고, 값이 정확히 같아야 한다(README 참고).
 * preview 는 dev 서버를 함께 쓰므로 development 와 scheme 이 같다. 한 Android 기기에 둘 다 깔면
 * 로그인 콜백을 받을 앱이 둘이 되어 앱 선택 창이 뜨거나 다른 앱이 열릴 수 있으니 하나만 설치한다.
 */
const scheme = IS_DEV || IS_PREVIEW ? 'taekbaewatshong-admin-dev' : 'taekbaewatshong-admin';

const appName = IS_DEV
  ? '택배왔숑 관리자 (dev)'
  : IS_PREVIEW
    ? '택배왔숑 관리자 (preview)'
    : '택배왔숑 관리자';

const config: ExpoConfig = {
  name: appName,
  slug: 'taekbaewatshong-admin',
  /** 동적 설정(app.config.ts)에서는 소유 계정을 명시해야 EAS 가 프로젝트를 찾는다. */
  owner: 'jyuuuuu0',
  version: '0.2.1',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme,
  // 다크 시안이 없어 화면을 밝게만 그린다. Alert·키보드 같은 네이티브 UI 도 밝게 맞춘다.
  // 네이티브 설정이라 OTA 로 못 바꾸니, 다크 대응 시 새 빌드와 함께 'automatic' 으로 되돌린다.
  userInterfaceStyle: 'light',
  assetBundlePatterns: ['**/*'],

  /**
   * EAS Update(OTA). eas.json 의 빌드 프로필이 channel 을 쓰므로 필요하다.
   * 스토어 재심사 없이 JS 변경분만 기기에 내려보낼 수 있다.
   *
   * runtimeVersion 이 같은 빌드끼리만 업데이트가 적용된다.
   * appVersion 정책이면 위의 `version` 값이 기준이 되므로,
   * 네이티브 의존성이나 scheme 같은 네이티브 설정을 바꿨다면 version 을 올리고 새로 빌드해야 한다.
   * 안 올리면 기존 빌드가 OTA 로 새 JS 만 받아, 네이티브에 등록되지 않은 scheme 으로 로그인을 시도한다.
   */
  updates: {
    url: 'https://u.expo.dev/73c8dedd-a41b-4016-bac5-fa32a4b9e294',
  },
  runtimeVersion: {
    policy: 'appVersion',
  },

  ios: {
    supportsTablet: false,
    bundleIdentifier: bundleId,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },

  android: {
    package: bundleId,
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      // 위에서 아래로 밝은 차콜 → 짙은 차콜 그라데이션. 학생 앱(크림)과 한눈에 구분되게 더 어둡게 둔다.
      backgroundImage: './assets/android-icon-background.png',
      backgroundColor: '#3A3A42',
    },
    predictiveBackGestureEnabled: false,
  },

  plugins: [
    'expo-router',
    // 앱에서 Face ID 인증을 쓰지 않으므로 기본 영문 Face ID 권한 문구를 넣지 않는다.
    ['expo-secure-store', { faceIDPermission: false }],
    [
      'expo-camera',
      {
        cameraPermission:
          '택배 송장의 바코드를 스캔해 도착 처리하기 위해 카메라 접근이 필요합니다.',
        // 동영상 녹화를 안 하므로 쓰지 않는 마이크 권한 문구(기본 영문)가 Info.plist 에 들어가지 않게 뺀다.
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#FFFFFF',
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
  },

  extra: {
    // Expo Router 는 루트 폴더의 모든 .tsx 를 라우트로 만든다.
    // src/app 은 FSD app 계층(providers·전역 초기화)이라 라우트만 담는 하위 폴더를 가리킨다.
    router: {
      root: './src/app/routes',
    },
    eas: {
      // 비밀값이 아니므로 리터럴로 박는다.
      // eas.json 의 base 프로필에 EXPO_NO_DOTENV=1 이 있어 빌드 중에는 .env 를 읽지 않는다.
      // 환경 변수로 빼면 로컬에서만 되고 EAS 빌드에서 undefined 가 된다.
      projectId: '73c8dedd-a41b-4016-bac5-fa32a4b9e294',
    },
  },
};

export default config;
