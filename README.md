# 택배왔숑 (TaekBaeWatShong)

기숙사 택배 수령 알림과 방치·분실 예방 서비스. pnpm + Turborepo 모노레포이며, 앱 두 개(사용자용 `client`,
관리자용 `admin`)가 **FSD(Feature-Sliced Design)** 구조로 되어 있습니다.

## 구현 현황

| 앱     | 서버 연동                                                                                                                                                                                     | 화면만 있음(목업·준비 중)                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| client | DataGSM 로그인·로그아웃, 홈 택배 목록·요약, 택배 등록, 택배 회수, 분실 신고, 알림 목록·읽음·삭제, 방치 택배 순위, 대리 수령인 지정·부탁받은 택배, 푸시 토큰 등록·해제·알림 수신, 채팅         | -                                              |
| admin  | DataGSM·Google·이메일 로그인·로그아웃, 초대 코드 이메일 등록, 홈(도착·미도착·가져감 목록), 방치자 목록, 알림 목록·읽음·삭제, 분실 신고 목록, 채팅, VOID 팀 계정 기능 제한·초대 메뉴 노출 조건 | 관리자 가입(`/signup`, 진입 경로·서버 연동 전) |

## 요구 사항

- Node.js 22.17.0 (`.nvmrc`)
- pnpm 12 (`corepack enable pnpm`)
- iOS 빌드는 macOS 필요 / Android 는 Android Studio + JDK 17

## 시작하기

```bash
pnpm install
cp apps/client/.env.example apps/client/.env
cp apps/admin/.env.example  apps/admin/.env

pnpm dev:client   # 사용자 앱 (포트 8081)
pnpm dev:admin    # 관리자 앱 (포트 8082)
```

`expo-notifications` · `expo-secure-store` 를 쓰므로 Expo Go 가 아니라
**development build** 가 필요합니다.

## 워크스페이스 구조

```
.
├── apps/
│   ├── client/                    # 사용자 앱
│   └── admin/                     # 관리자 앱
└── packages/
    ├── types/                     # 공유 타입 · zod 스키마
    ├── api/                       # API 클라이언트 · 서버 상태 훅
    └── utils/                     # 도메인 중립 유틸
```

내부 패키지는 빌드 단계 없이 **TypeScript 소스를 그대로 export** 합니다
(`main: ./src/index.ts`). Metro 가 워크스페이스 루트를 watch 하므로
`packages/*` 를 수정하면 앱에 바로 HMR 로 반영됩니다.

## FSD 계층

두 앱 모두 `src/` 아래 같은 6개 계층을 씁니다.

```
apps/client/src/
├── app/            # 앱 진입점 · Provider · 라우터 · 전역 설정
│   ├── routes/     #   └ Expo Router 라우트 (아래 주의 참고)
│   └── providers/
├── pages/          # 실제 화면
├── widgets/        # 여러 기능을 조합한 큰 UI
├── features/       # 사용자의 특정 행동
├── entities/       # 서비스의 핵심 도메인
└── shared/         # 특정 도메인에 종속되지 않는 것
    ├── ui/
    ├── hooks/
    ├── lib/
    ├── constants/
    └── assets/
```

### 의존 방향

높은 계층은 낮은 계층을 가져다 쓸 수 있지만, 낮은 계층은 높은 계층을
**절대 import 하면 안 됩니다.**

```
app → pages → widgets → features → entities → shared
```

### 슬라이스 내부 구조

각 슬라이스는 필요한 세그먼트만 만들고, `index.ts` 로 public API 를 노출합니다.
슬라이스 바깥에서는 항상 `index.ts` 를 통해서만 가져다 씁니다.

```
entities/parcel/
├── ui/         # 컴포넌트
├── model/      # 상태 · 훅 · 비즈니스 로직
├── api/        # 이 슬라이스 전용 요청
├── lib/        # 슬라이스 전용 헬퍼
└── index.ts    # public API
```

### ⚠️ Expo Router 와 `app` 계층

Expo Router 는 **라우트 루트 폴더 안의 모든 `.ts`/`.tsx` 를 라우트로 만듭니다.**
`src/app/providers/app-providers.tsx` 를 라우트 루트에 두면 `/providers/app-providers`
라는 빈 라우트가 생겨 버립니다.

그래서 라우트 루트를 `src/app/routes/` 로 분리하고 `app.config.ts` 에 명시했습니다.

```ts
extra: {
  router: { root: './src/app/routes' },
}
```

- `src/app/routes/` — `_layout.tsx` 와 라우트 파일만 둡니다. 라우트 파일은
  `pages` 계층 화면을 re-export 하는 한 줄이면 충분합니다.
  ```tsx
  // src/app/routes/(tabs)/index.tsx
  export { HomePage as default } from '@/pages/home';
  ```
- 하단 탭 화면은 `(tabs)` 그룹에 둡니다. 괄호 폴더는 URL 에 나타나지 않아
  `(tabs)/index.tsx` 가 `/`, `(tabs)/register.tsx` 가 `/register` 가 됩니다.
  탭 바 구성은 `(tabs)/_layout.tsx` 에 있습니다. 탭 없이 쌓이는 화면(`login`, `overdue-ranking`,
  `report/[invoiceNumber]` 등)은 `routes/` 바로 아래에 둡니다.
- `src/app/providers` — 라우트가 아닌 app 계층 코드는 여기에 둡니다.

## 스크립트

| 명령              | 설명                                |
| ----------------- | ----------------------------------- |
| `pnpm dev:client` | 사용자 앱 개발 서버 (8081)          |
| `pnpm dev:admin`  | 관리자 앱 개발 서버 (8082)          |
| `pnpm lint`       | 전 패키지 ESLint                    |
| `pnpm lint:fix`   | ESLint 자동 수정                    |
| `pnpm typecheck`  | 전 패키지 `tsc --noEmit`            |
| `pnpm test`       | Jest + React Native Testing Library |
| `pnpm format`     | Prettier 일괄 포맷                  |
| `pnpm clean`      | 빌드 산출물 + node_modules 정리     |

Turborepo 가 패키지 단위로 캐싱하므로 두 번째 실행부터는 변경된 패키지만 돕니다.
공유 설정(`tsconfig.base.json`, `eslint.config.base.mjs` 등)은 루트에 있고,
각 패키지가 상대 경로로 extends 합니다.

## 환경 변수

`EXPO_PUBLIC_` 접두사가 붙은 값만 클라이언트 번들에 주입됩니다.
**비밀 값은 절대 넣지 마세요 — 번들에 평문으로 박힙니다.**

| 변수                        | 설명                                                                        |
| --------------------------- | --------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`       | REST API 베이스 URL                                                         |
| `EXPO_PUBLIC_WS_URL`        | 채팅 실시간 수신(STOMP) 주소 `ws(s)://<서버>/ws-chat`. 비우면 폴링만 씁니다 |
| `EXPO_PUBLIC_DEV_SKIP_AUTH` | 사용자 앱 전용. `true` 면 개발 모드(`__DEV__`)에서 로그인 가드를 건너뜁니다 |
| `APP_VARIANT`               | `development` / `preview` / `production`                                    |

앱과 사용자에 따라 로그인 수단이 다릅니다.

- **사용자 앱 (`apps/client`)**: 학생과 선생님이 DataGSM OAuth로 로그인합니다.
- **관리자 앱 (`apps/admin`)**: 학생생활안전부 선생님·관리자는 DataGSM, 택배기사님은 Google OAuth로
  회원가입·로그인합니다.

OAuth 인가 흐름은 백엔드([TaekBaeWatShong_SERVER](https://github.com/VOID-GSM/TaekBaeWatShong_SERVER))가
수행하므로 앱에는 Client ID·Secret 을 두지 않습니다. 필요한 값은 `EXPO_PUBLIC_API_URL` 뿐입니다.

1. 앱이 인증 브라우저로 `/auth/login?provider=datagsm`(사용자 앱) 또는
   `/auth/admin/login?provider=datagsm|google`(관리자 앱)을 엽니다.
2. 백엔드가 로그인을 마치고 앱 딥링크로 `?code=`(실패 시 `?error=`)를 붙여 돌려보냅니다.
3. 앱이 30초 안에 `GET /auth/token?code=` 로 JWT 를 받고, `GET /api/users/me` 로 사용자와
   역할을 확인한 뒤 `expo-secure-store` 에 세션을 저장합니다.

OAuth 로그인에는 따로 가입 단계가 없습니다. 처음 로그인하는 계정은 백엔드가 자동으로 가입시키며,
학생·선생님 역할은 백엔드가 DataGSM 계정 유형으로 판별하므로 앱은 역할을 보내지 않습니다. 관리자 앱은
provider 와 관계없이 백엔드 `ADMIN_EMAILS` 에 등록된 이메일만 허용됩니다.

관리자(`role: ADMIN`)는 `adminType` 으로 나뉩니다(SERVER#66). 초대 코드를 발급할 때 유형을 고르고,
그 코드로 등록한 관리자가 이 유형이 됩니다.

| `adminType` | 대상           | 관리자 앱에서 쓸 수 있는 기능                                 |
| ----------- | -------------- | ------------------------------------------------------------- |
| `STAFF`     | 학생생활안전부 | 모든 기능(택배 현황, 방치자, 분실 신고, 채팅, 채팅 신고 처리) |
| `DRIVER`    | 택배기사       | 로그인 불가(관리자 앱은 `STAFF` 만 허용)                      |

사용자 앱의 "학생생활안전부 문의하기"는 `adminType` 이 `STAFF` 인 관리자와만 방을 엽니다.
사용자 앱은 DataGSM 로그인과 함께 이메일 로그인·회원가입(`/auth/email/*`, 가입 전 메일 인증번호 확인)을 씁니다.
관리자 앱은 소셜 로그인과 함께 이메일 로그인(`POST /auth/email/admin/login`, 이미 관리자인 이메일 가입 계정만)과
초대 코드 이메일 등록(`POST /auth/email/admin/signup`)을 씁니다. 등록은 새 이메일이면 계정을 만들고, 이미 이메일로
가입한 계정이면 비밀번호가 맞을 때 관리자로 올립니다(이름·비밀번호는 바뀌지 않음). 로그인·등록 뒤에도 `STAFF` 만 들어옵니다.
관리자 앱의 가입 화면(`/signup`)은 UI 만 있습니다.

### 세션 유지와 로그아웃

서버는 로그인할 때 액세스 토큰(JWT, 1시간)과 refresh token(30일)을 함께 줍니다. refresh token 은 재발급할 때마다
새로 바뀌고 그 시점부터 다시 30일이라, 30일 넘게 앱을 쓰지 않아야 만료됩니다. 만료 시각은 토큰의 `exp` 로 판단합니다.

- 세션(액세스 토큰·refresh token·사용자)은 `expo-secure-store` 에 저장하고, 앱을 켤 때 읽어 메모리에 올립니다.
  API 요청은 메모리의 토큰만 씁니다.
- **사용자 앱**은 액세스 토큰 만료 1분 전에 `POST /auth/refresh` 로 재발급합니다(앱을 켠 채면 타이머, 아니면 요청 직전·앱 시작 때).
  동시에 여러 요청이 와도 재발급은 한 번만 보냅니다. 네트워크 오류로 실패하면 로그인은 유지하고 5초 뒤부터 간격을 늘려 가며(5·15·30·60초) 다시 시도합니다.
- 아래 경우에 자동으로 로그아웃되고, 가드가 로그인 화면으로 보냅니다.
  - 서버가 refresh token 을 거절했을 때(30일 만료·폐기·재사용 감지)
  - 서버가 `401` 을 돌려줬을 때
  - refresh token 이 없는 세션(재발급을 넣기 전에 로그인한 세션)이 만료됐을 때 — 다시 로그인하면 이후에는 재발급된다
- 로그아웃하면 `POST /auth/logout` 으로 서버의 refresh token 도 폐기합니다.
- **관리자 앱**도 같은 방식으로 재발급합니다. 더해서
  - 만료 시각을 이 기기 시계 기준(토큰을 받은 시각 + `exp - iat`)으로 계산해, 기기 시계가 서버와 달라도 재발급이 반복되지 않습니다.
  - 요청이 `401`·로그인 리다이렉트를 받으면 바로 로그아웃하지 않고 한 번 재발급한 뒤 원래 요청을 다시 보냅니다
    (`configureApi` 의 `refreshAccessToken`). 재발급이 거절됐을 때만 로그아웃합니다.
  - 학생생활안전부가 아니어서 로그인을 막으면 받은 refresh token 도 폐기합니다.
- 저장값이 깨져 있으면(파싱·형식 오류) 지웁니다. 기기가 잠겨 있는 등 저장소를 읽지 못한 경우는
  일시적일 수 있어 저장값을 남기고 로그아웃 상태로만 시작합니다.
- 로그아웃 버튼: 사용자 앱은 홈 이름 옆, 관리자 앱은 홈 탭에 있습니다.

### 채팅 실시간 수신

채팅은 REST 로 보내고, STOMP(WebSocket) 개인 큐 `/user/queue/chat` 으로 받습니다(서버 `docs/CHAT-REALTIME.md`).

- 두 앱 모두 로그인해 있고 앱이 백그라운드가 아닐 때 `EXPO_PUBLIC_WS_URL` 로 연결합니다(`app/providers/chat-realtime-connector.tsx`).
  CONNECT 헤더에는 연결할 때마다 새로 읽은 액세스 토큰을 넣습니다. 서버가 토큰 만료로 닫으면(`4001`) 새 토큰으로 다시 연결합니다.
- `MESSAGE` 는 열어 둔 방의 메시지 목록에 넣고(`id` 로 중복 제거), `READ` 는 상대가 읽었으면 내가 보낸 메시지를 읽음으로 바꿉니다.
  방 목록·탭 배지의 안 읽은 수는 이벤트 값이 근사값이라 다시 받아 맞춥니다.
- 연결될 때마다 방 목록과 열어 둔 방을 다시 받습니다. 끊겨 있던 동안의 이벤트는 다시 오지 않기 때문입니다.
- 연결돼 있으면 채팅 폴링을 60초로 늦추고(이벤트가 없는 변경·놓친 이벤트용), 끊겨 있거나 주소가 없으면 예전처럼 폴링합니다(방 목록 10초, 메시지 5초).
- 메시지 전송은 REST 그대로입니다. 서버가 STOMP SEND 를 막습니다.

### 푸시 알림 (사용자 앱)

로그인하거나 세션을 복원하면 알림 권한을 확인하고, Expo 푸시 토큰을 `POST /notification/token` 으로 등록합니다.
로그아웃하면(자동 로그아웃 포함) `DELETE /notification/token` 으로 지웁니다(만료된 토큰으로도 지움, SERVER#41). 웹·시뮬레이터나 권한을
거절한 경우는 등록하지 않습니다.

- 앱을 쓰는 중에 온 알림도 배너·알림창으로 띄우고, 알림을 받으면 알림 목록(홈 알림 아이콘 빨간 점 포함)을 다시 받습니다.
- 알림을 누르면(앱이 꺼져 있었던 경우 포함) 홈 목록에서 그 알림의 택배를 찾아 강조하고 그 알림을 읽음 처리합니다. 알림 화면에서 알림을 눌러도 같습니다. 대리 수령 부탁(`DELEGATED`) 알림은 부탁받은 택배 화면으로 갑니다. 목록에 없으면 한 번 다시 받아 보고, 그래도 없으면 찾을 수 없다고 안내합니다. 로그인 전에 누른 알림은 로그인한 뒤 이동합니다.
- 서버는 푸시 `data` 에 `{ notificationId, type, parcelId }` 를 넣어 보냅니다(SERVER#33). 이 형식이 아닌 알림은 처리하지 않습니다.
- 푸시 토큰은 Expo Go 로 받을 수 없어 development build 가 필요합니다.
- iOS 는 EAS 프로젝트에 APNs 키가 등록돼 있어야 알림이 전달됩니다.
- Android 는 앱에 Firebase 설정(`google-services.json`)이 들어가야 토큰이 발급되고, EAS 프로젝트에 FCM V1 서비스 계정 키가 등록돼 있어야 알림이 전달됩니다. 아래 "Android FCM 설정" 참고.

#### Android FCM 설정

1. Firebase 프로젝트 하나에 Android 앱 세 개를 등록합니다: `com.taekbaewatshong`(출시용, iOS 번들 ID 도 같음), `kr.hs.gsm.taekbaewatshong.preview`, `kr.hs.gsm.taekbaewatshong.dev`. 그러면 `google-services.json` 하나에 세 앱이 모두 들어갑니다.
2. 공개 레포라 `google-services.json` 은 커밋하지 않습니다(`.gitignore` 에 등록됨). 대신 파일 경로를 `GOOGLE_SERVICES_JSON` 환경 변수로 넘깁니다.
   - EAS 빌드: EAS 프로젝트에 **파일** 타입 환경 변수 `GOOGLE_SERVICES_JSON` 을 만들어 development·preview·production 환경에 모두 올립니다.
     ```bash
     eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment development --environment preview --environment production
     ```
   - 로컬 빌드(`npx expo prebuild`·`npx expo run:android`): 파일을 `apps/client/google-services.json` 에 두고 `apps/client/.env` 에 `GOOGLE_SERVICES_JSON=./google-services.json` 을 추가합니다. `eas build --local` 은 `EXPO_NO_DOTENV=1` 때문에 `.env` 를 읽지 않으니 `GOOGLE_SERVICES_JSON=./google-services.json eas build --local ...` 처럼 셸 환경 변수로 넘깁니다.
3. Firebase 콘솔에서 서비스 계정 키(JSON)를 받아 `eas credentials` → Android → Google Service Account → FCM V1 으로 등록합니다(서버가 Expo Push 로 보낸 알림을 FCM 으로 전달하는 데 필요).
4. `google-services.json` 이 없으면 빌드는 되지만, 앱을 켤 때 `Default FirebaseApp failed to initialize` 로그가 찍히고 Android 푸시 토큰이 발급되지 않습니다.

백엔드 환경 변수의 리다이렉트 URI 는 앱 scheme 과 정확히 일치해야 합니다.
서버는 리다이렉트 URI 를 앱마다 하나만 가지므로, scheme 은 바라보는 서버별로 나눕니다. stg 서버가 없어 preview 도 dev 서버와 development 의 scheme 을 함께 씁니다.

| variant               | 서버                                           | `OAUTH2_REDIRECT_URI`                   | `ADMIN_OAUTH2_REDIRECT_URI`                   |
| --------------------- | ---------------------------------------------- | --------------------------------------- | --------------------------------------------- |
| development · preview | `https://taekbaewatshong-dev.https.gsmsv.site` | `taekbaewatshong-dev://oauth2/redirect` | `taekbaewatshong-admin-dev://oauth2/redirect` |
| production            | `https://taekbaewatshong.https.gsmsv.site`     | `taekbaewatshong://oauth2/redirect`     | `taekbaewatshong-admin://oauth2/redirect`     |

한 기기에 development 와 preview 를 같이 깔면 로그인 뒤 다른 쪽 앱이 열릴 수 있으니 하나만 설치하세요.

로컬 서버(`localhost`)도 `.env` 의 `APP_VARIANT=development` 를 따르므로 development 값을 씁니다.

앱과 서버의 scheme 이 다르면 로그인이 안 되므로, scheme 을 바꿀 때는 아래 순서로 전환합니다.

1. 두 앱 `app.config.ts` 의 `version` 을 올려 머지합니다. 기존 빌드는 새 JS 를 OTA 로 받지 않아 이전 scheme 으로 계속 로그인됩니다.
2. 바뀐 variant 를 새로 빌드해 테스터에게 배포합니다. 서버를 바꾸기 전까지 새 빌드는 로그인되지 않습니다.
3. 새 빌드 설치를 확인한 뒤 해당 서버의 `OAUTH2_REDIRECT_URI`·`ADMIN_OAUTH2_REDIRECT_URI` 를 표의 값으로 바꿉니다. 이때부터 이전 빌드는 로그인되지 않으니 새 빌드를 설치해야 합니다.

development build 는 JS 를 로컬 Metro 에서 받아 `version` 으로 막히지 않습니다. 이 변경을 받은 뒤에는 development build 도 새로 설치하세요.

커스텀 scheme 딥링크는 Expo Go 에서 받을 수 없으므로 DataGSM 로그인은 development build 에서 확인하세요.
Expo Go 에서는 로그인 화면의 **이메일로 로그인 / 이메일로 회원가입**을 쓰면 됩니다(딥링크를 쓰지 않음). 회원가입은 메일 인증번호 확인이 필요하므로, 바라보는 서버에 메일 환경 변수(`MAIL_USERNAME`·`MAIL_PASSWORD`)가 설정돼 있어야 합니다.

EAS projectId 는 환경 변수가 **아닙니다.** `eas.json` 의 base 프로필에
`EXPO_NO_DOTENV=1` 이 있어 EAS 빌드 중에는 `.env` 를 읽지 않기 때문에,
환경 변수로 빼면 로컬에서만 되고 빌드에서 undefined 가 됩니다.
비밀값도 아니므로 `app.config.ts` 의 `extra.eas.projectId` 에 리터럴로 적습니다.

## 빌드 / 배포 (EAS)

`eas-cli` 는 루트 devDependency 로 고정되어 있습니다. 전역 설치할 필요 없이
`pnpm eas` 로 쓰면 팀 전체가 같은 버전을 씁니다.

```bash
pnpm eas login                       # expo.dev 계정 필요

# 앱마다 따로 발급받고, 나온 projectId 를 app.config.ts 에 적는다.
cd apps/client && pnpm exec eas init
cd ../admin    && pnpm exec eas init

pnpm eas:build:client --profile development --platform android
```

동적 설정(`app.config.ts`)이라 `eas init` 이 projectId 를 자동으로 써넣지 못합니다.
출력된 값을 `extra.eas.projectId` 에 직접 붙여넣어야 합니다.

업로드 제외 목록은 `.gitignore` 를 그대로 씁니다. `.easignore` 를 만들면
**`.gitignore` 가 통째로 무시되어** `.env` 같은 파일이 빌드 서버로 올라가므로 두지 않습니다.

`eas.json` 에 `development` / `preview` / `production` 세 프로필이 있고,
프로필마다 번들 ID 가 다릅니다. API 서버는 `development`·`preview` 가 dev 서버, `production` 이 운영 서버입니다.

OTA 업데이트(EAS Update)는 `runtimeVersion.policy: 'appVersion'` 이라 `version` 이 같은 빌드에만
적용됩니다. **네이티브 모듈이나 네이티브 설정(`scheme` 등)을 추가·변경했다면 `app.config.ts` 의 `version` 을 올리고 새로 빌드하세요.**
그대로 두면 기존 빌드가 새 JS 를 받는 순간 네이티브 모듈을 찾지 못해 앱이 깨지거나, 등록되지 않은 scheme 을 써서 로그인이 안 됩니다.

## CI/CD (GitHub Actions)

| 워크플로우                           | 언제                      | 하는 일                                                                                               |
| ------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `CI` (`ci.yml`)                      | PR                        | `format:check` → `lint` → `typecheck` → `test`                                                        |
| `Deploy (EAS Update)` (`deploy.yml`) | `develop`·`main` 푸시     | CI 통과 후 두 앱에 OTA 배포. `develop` → `preview` 채널, `main` → `production` 채널                   |
| `EAS Build` (`eas-build.yml`)        | Actions 탭에서 직접 실행  | 앱·프로필·플랫폼을 골라 EAS 빌드를 등록(완료는 expo.dev 에서 확인)                                    |
| `Legal Pages` (`legal-pages.yml`)    | `main` 푸시(약관 변경 시) | `packages/legal` 로 개인정보 처리방침·이용약관·계정 삭제 안내 웹 페이지를 만들어 GitHub Pages 에 배포 |

- pnpm store 와 turbo 캐시를 저장해 두어 바뀌지 않은 패키지는 다시 검사하지 않습니다.
- OTA 는 `apps`·`packages`·`pnpm-lock.yaml` 이 바뀐 경우에만 배포합니다. `eas update` 는 빌드 프로필의 env 를
  읽지 않으므로 `eas.json` 의 같은 이름 프로필 env(API URL 등)를 넣어서 번들합니다.
- 빌드는 플랜의 월 빌드 횟수를 쓰므로 자동으로 돌리지 않습니다. 네이티브 의존성이나 `version` 을 바꿨을 때 실행하세요.
- `workflow_dispatch` 워크플로우는 기본 브랜치(`main`)에 파일이 있어야 Actions 탭에 나타납니다.

필요한 설정:

- **`EXPO_TOKEN` 시크릿**: expo.dev 의 앱 소유 계정(`jyuuuuu0`)에서 Access Token 을 만들어
  레포 Settings → Secrets and variables → Actions 에 `EXPO_TOKEN` 으로 등록합니다.
- **GitHub Pages**: Settings → Pages → Source 를 "GitHub Actions" 로 둡니다. 배포 주소
  `https://void-gsm.github.io/TaekBaeWatShong_APP/privacy/` 를 스토어의 개인정보 처리방침 URL 로 씁니다.
  로컬 확인은 `pnpm legal:build` 후 `dist/legal-site/` 를 엽니다.
- **iOS 빌드**: `--non-interactive` 로 돌기 때문에 EAS 에 Apple 인증서·프로비저닝 프로필이 미리 있어야 합니다.
  처음 한 번은 로컬에서 `pnpm eas:build:client --platform ios` 로 자격 증명을 만들어 두세요.

## 커밋 전 검사

Husky `pre-commit` 훅이 lint-staged 를 돌려 스테이징된 파일만
ESLint `--fix` + Prettier 로 정리합니다. 패키지마다 `.lintstagedrc.json` 이
있어 각자의 ESLint 설정으로 검사됩니다.
