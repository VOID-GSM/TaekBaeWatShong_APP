import type { ViewStyle } from 'react-native';

/**
 * 간격. xs~2xl 은 Figma 변수(space/*).
 * mdPlus·3xl·4xl 은 시안에 변수 없이 쓰인 수치를 토큰으로 올린 것 — 디자이너 확인 필요.
 */
export const spacing = {
  '2xs': 2,
  xs: 4,
  /** 채팅 목록 카드의 시각·안 읽음 배지 사이 */
  xsPlus: 6,
  sm: 8,
  /** 채팅 목록·말풍선 사이 간격 (시안 gap 10, 변수 없음) */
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
  /** 약관 전문 상자. client radius.sm 과 같은 값 — 시안 없음, 디자인 미대조. */
  sm: 10,
  md: 16,
  lg: 22,
  xl: 26,
  '2xl': 32,
  /** 하단 탭 바 위쪽 모서리. Figma 에 변수 없이 쓰인 값. */
  sheet: 20,
  full: 999,
} as const;

export const size = {
  buttonL: 56,
  /** 브랜드 버튼 높이 */
  buttonM: 52,
  field: 52,
  topBar: 56,
  /** TopBar 아이콘 버튼 터치 영역 */
  iconButton: 40,
  /** TopBar 아이콘 */
  iconL: 24,
  /** 버튼 안 아이콘 */
  iconM: 22,
  /** 이름 첫 글자를 보여 주는 원형 아바타 */
  avatarS: 36,
  /** 카드 안 버튼 높이 */
  buttonS: 40,
  /** 화면에서 띄운 하단 탭 바(캡슐) 높이. 시안에 없는 값 — 디자이너 확인 필요. */
  tabBar: 62,
  /** 하단 탭 바에서 선택된 항목 뒤 알약. 가로는 칸 너비를 채운다. */
  tabPillHeight: 50,
  /** 탭·세그먼트처럼 글자만 있는 누름 영역의 최소 높이 (iOS 권장 44) */
  touchTarget: 44,
  /** 안내 상자 아이콘 */
  iconS: 18,
  /** 한 줄 안내의 작은 아이콘 */
  iconXs: 16,
  /** 머리글·알림 버튼 아이콘 */
  iconHeading: 20,
  /** 발급된 기사 QR 이미지 */
  qrCode: 200,
  /** QR 인식 카메라 영역 높이 */
  scanViewfinder: 300,
  /** 뷰파인더 안 모서리 프레임 */
  scanFrame: 220,
  /** 홈 택배 행 높이 (Figma `ParcelRow`) */
  parcelRow: 80,
  /** 구역 문자 상자 */
  zoneLetter: 40,
  /** 방치 순위 숫자 원 */
  rankBadge: 28,
  /** 목록·상태 카드(로딩·에러·빈 상태)의 최소 높이. 시안 없음 — 임의 값. */
  statusCard: 120,
  /** 말풍선 옆 상대 아바타. 시안에 없는 요소 — 디자이너 확인 필요. */
  avatarBubble: 32,
  /** 채팅방 헤더 아바타 */
  avatarM: 40,
  /** 채팅 목록 아바타 */
  avatarL: 52,
  /** 채팅 목록 카드 높이 */
  chatListItem: 84,
  /** 채팅 목록의 안 읽음 개수 원 */
  unreadBadge: 20,
  /** 말풍선 최대 폭 */
  bubbleMaxWidth: 270,
  /** 채팅 입력칸·전송 버튼 높이 */
  chatInput: 48,
  /** 입력칸 안 전송 버튼 */
  chatSend: 36,
  /** 전송 아이콘 */
  iconSend: 18,
  /** 택배 스캔 결과 카드 최소 높이 — 결과가 바뀌어도 아래 요소가 덜 움직이게. 디자이너 확인 필요 */
  arrivalResult: 140,
  /** 이 너비 이상이면 택배 스캔 화면을 두 칸으로 나눈다 (태블릿·노트북). */
  wideLayout: 768,
  logoMark: 130,
  logoRing: 160,
  logoHalo: 220,
  /** 로그인 화면 마스코트 가로 크기 */
  mascotHero: 220,
  /** 빈 상태 안내 마스코트 가로 크기 */
  mascotEmpty: 112,
} as const;

export const opacity = { pressed: 0.85, disabled: 0.6 } as const;

/** 테두리 두께 */
export const borderWidth = { thin: 1, thick: 2 } as const;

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
  /** QR 뷰파인더 스캔 선의 빛 번짐 (Figma `Scan line` 그림자) */
  scanGlow: {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 12,
        spreadDistance: 2,
        color: 'rgba(251, 187, 124, 0.9)',
      },
    ],
  },
} satisfies Record<string, ViewStyle>;
