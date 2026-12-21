import type { ViewStyle } from 'react-native';

/**
 * 간격. xs~2xl 은 Figma 변수(space/*).
 * mdPlus·3xl·4xl 은 시안에 변수 없이 쓰인 수치를 토큰으로 올린 것 — 디자이너 확인 필요.
 * (Figma 의 space/3xl 은 32 라 여기 3xl(28)과 다르다.)
 */
export const spacing = {
  '2xs': 2,
  xs: 4,
  xsPlus: 6,
  sm: 8,
  /** 말풍선 사이 간격 (시안 gap 10, 변수 없음) */
  smPlus: 10,
  md: 12,
  mdPlus: 14,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 40,
} as const;

/** Figma 변수(radius/*). */
export const radius = {
  /** 말풍선 꼬리 쪽 모서리. 시안은 space/xs(4) 변수를 radius 로 썼다. */
  xs: 4,
  sm: 10,
  /** 입력 카드(분실 신고 C9)도 이 값을 쓴다. */
  md: 16,
  lg: 22,
  xl: 26,
  '2xl': 32,
  /** 하단 탭 바 위쪽 모서리. Figma 에 변수 없이 쓰인 값. */
  sheet: 20,
  full: 999,
  logoMark: 40,
} as const;

export const size = {
  buttonL: 56,
  buttonM: 40,
  /** 입력칸 높이 */
  field: 52,
  /** 안내 문구·링크 옆 작은 아이콘 */
  iconS: 14,
  /** 버튼 안 아이콘 */
  iconM: 22,
  /** 머리글 아이콘 버튼 안 아이콘 */
  iconL: 24,
  iconButton: 40,
  topBar: 56,
  /** 화면에서 띄운 하단 탭 바(캡슐) 높이 */
  tabBar: 62,
  /** 하단 탭 바에서 선택된 항목 뒤 알약. 가로는 칸 너비를 채운다. */
  tabPillHeight: 50,
  /** 회수 탭의 내 수령 QR 이미지 (admin 의 기사 QR 과 같은 크기) */
  qrCode: 200,
  /** 말풍선 옆 상대 아바타. 시안에 없는 요소 — 디자이너 확인 필요. */
  avatarBubble: 32,
  /** 채팅 헤더 아바타 */
  avatarM: 40,
  /** 채팅 목록 아바타 */
  avatarL: 52,
  /** 채팅 목록 카드 최소 높이 */
  chatListItem: 84,
  /** 채팅 목록 안 읽음 개수 배지 */
  unreadBadge: 20,
  /** 말풍선 최대 폭 */
  bubbleMaxWidth: 270,
  /** 채팅 입력칸·전송 버튼 높이 */
  chatInput: 48,
  /** 입력칸 안 전송 버튼 */
  chatSend: 36,
  /** 전송 아이콘 */
  iconSend: 18,
  logoMark: 130,
  logoRing: 160,
  /** 로그인 화면 마스코트 가로 크기 */
  mascotHero: 220,
  /** 빈 상태 안내 마스코트 가로 크기 */
  mascotEmpty: 112,
  /** 완료 안내 줄 옆 작은 마스코트 */
  mascotDone: 64,
  /** 설정 계정 카드 프로필 원 */
  avatarProfile: 56,
  /** 설정 목록 행 최소 높이 */
  listRow: 56,
  /** 화면 상단 헤더(뒤로가기 + 제목) 높이. C9 스크린샷 추정 — 디자이너 확인 필요. */
  header: 56,
  /**
   * 회수 화면 운송장 바코드 카메라. 뷰파인더 높이, 바코드를 맞출 가로로 긴 사각형, 모서리 선 길이.
   * 시안에 없는 요소 — 디자이너 확인 필요.
   */
  scanViewfinder: 300,
  scanFrameWidth: 260,
  scanFrameHeight: 120,
  scanCorner: 24,
  /** 회수 확인 카드(C8)의 체크 원 지름과 '회수 완료 처리' 버튼 높이 */
  resultCheck: 48,
  resultCheckGlyph: 26,
  buttonResult: 52,
  /** 회수 결과 안내 토스트 아이콘. 시안에 없는 요소 — 디자이너 확인 필요. */
  claimToastIcon: 20,
  /** 최소 터치 영역 */
  touchTarget: 44,
  /** 방치 순위 숫자 원 */
  rankBadge: 36,
  /** 택배 카드 왼쪽 구역 타일 */
  parcelTile: 52,
  /** 체크박스 네모. 시안에 없는 요소 — 디자이너 확인 필요. */
  checkbox: 22,
  /** 한 줄 입력 카드 높이. C9 스크린샷 추정(약 49) — 디자이너 확인 필요. */
  inputM: 48,
  /** 여러 줄 입력 카드 최소 높이. C9 스크린샷 추정(약 133) — 디자이너 확인 필요. */
  inputMultiline: 132,
  /** 하단 고정 버튼(취소·제출) 높이. C9 스크린샷 추정(약 49) — 디자이너 확인 필요. */
  buttonFooter: 50,
} as const;

export const opacity = { pressed: 0.85, disabled: 0.6 } as const;

/** 테두리 두께 */
export const borderWidth = {
  thin: 1,
  thick: 2,
  /** 바코드 카메라 사각형 모서리 선 */
  scanCorner: 4,
} as const;

export const motion = { fast: 150, normal: 250, slow: 400 } as const;

/**
 * Figma 효과 스타일. 레이어가 둘이고 spread 가 있어 iOS shadow* / elevation 으로는
 * 표현이 안 되므로 `boxShadow`(New Architecture, Android 9+)를 쓴다.
 */
export const shadow = {
  // 흰 화면 위 흰 카드라 1px 테두리 선(spread)으로 경계를 또렷하게 하고, 그림자는 옅게만 둔다.
  card: {
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: 'rgba(24, 24, 27, 0.06)' },
      {
        offsetX: 0,
        offsetY: 8,
        blurRadius: 20,
        spreadDistance: -8,
        color: 'rgba(24, 24, 27, 0.1)',
      },
    ],
  },
  /**
   * 연한 브랜드 면(bgBrandSoft)을 배경에서 띄워 보이게 하는 브랜드 톤 그림자.
   * 시안에 없어 임의로 정했다 — 디자이너 확인 필요.
   */
  brandRaised: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 2,
        blurRadius: 6,
        spreadDistance: 0,
        color: 'rgba(242, 163, 90, 0.08)',
      },
      {
        offsetX: 0,
        offsetY: 10,
        blurRadius: 24,
        spreadDistance: -6,
        color: 'rgba(242, 163, 90, 0.22)',
      },
    ],
  },
  /** 화면에서 띄운 하단 탭 바. 시안에 없는 값 — 디자이너 확인 필요. */
  floating: {
    boxShadow: [
      { offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(24, 24, 27, 0.04)' },
      {
        offsetX: 0,
        offsetY: 10,
        blurRadius: 28,
        spreadDistance: -4,
        color: 'rgba(24, 24, 27, 0.1)',
      },
    ],
  },
  /** Figma `Shadow/Primary-Glow` — 브랜드 그라디언트 원형 아이콘 */
  primaryGlow: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 6,
        blurRadius: 16,
        spreadDistance: -2,
        color: 'rgba(242, 163, 90, 0.28)',
      },
    ],
  },
  logo: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 7.5,
        blurRadius: 20,
        spreadDistance: -2.5,
        color: 'rgba(242, 163, 90, 0.28)',
      },
    ],
  },
} satisfies Record<string, ViewStyle>;
