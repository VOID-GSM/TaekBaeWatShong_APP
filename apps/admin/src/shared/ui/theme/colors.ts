/**
 * 원본 색. 컴포넌트에서는 아래 의미 토큰만 쓴다.
 * 흰 배경 + 먹색 글자 + 중립 회색에, 마스코트(귤색 고양이)의 주황을 연하게(캐릭터 무늬 색) 올려 포인트로 쓴다.
 */
const palette = {
  white: '#ffffff',
  white15: 'rgba(255, 255, 255, 0.15)',
  white55: 'rgba(255, 255, 255, 0.55)',
  white78: 'rgba(255, 255, 255, 0.78)',
  gray25: '#fafafb',
  gray100: '#f3f3f5',
  gray200: '#eaeaee',
  gray300: '#d2d2d9',
  orange50: '#fff7ee',
  orange100: '#ffeedd',
  orange300: '#fdd3a6',
  yellow400: '#ffe2bd',
  orange400: '#fdd2a2',
  orange550: '#f9b97a',
  orange500: '#fbbb7c',
  orange600: '#f2a35a',
  /** 반투명 탭 바 위 선택 항목 알약 */
  ink900Tint: 'rgba(24, 24, 27, 0.07)',
  orange700: '#c96a1f',
  orange800: '#a3541a',
  gray400: '#92929c',
  gray600: '#62626b',
  ink800: '#222226',
  ink900: '#18181b',
  ink950: '#0d0d0f',
  red100: '#ffe6e6',
  red600: '#e02d2d',
  green100: '#e5f4e3',
  green700: '#2c7a43',
  amber100: '#fbe8bd',
  amber700: '#8f6200',
} as const;

export const lightColors = {
  bgApp: palette.white,
  bgSurface: palette.white,
  /** 블러 위에 덮는 반투명 흰 면 (하단 탭 바). 뒤 화면이 비치도록 옅게 둔다. */
  bgGlass: palette.white15,
  /** 스크롤하면 내용이 비치는 반투명 상단 헤더 */
  bgHeaderGlass: palette.white78,
  /** 반투명 탭 바에서 선택된 항목 뒤 알약 */
  bgGlassSelected: palette.ink900Tint,
  /** 반투명 면의 가장자리 하이라이트 */
  borderGlass: palette.white55,
  bgDark: palette.ink800,
  /** 내 말풍선 */
  bgBubbleMine: palette.orange300,
  bgBrandSoft: palette.orange50,
  bgBrandSofter: palette.orange100,
  bgSuccessSoft: palette.green100,
  bgDangerSoft: palette.red100,
  /** 오류는 아니지만 확인이 필요한 안내 (예: 이미 처리된 택배). 디자이너 확인 필요 */
  bgWarningSoft: palette.amber100,
  /** 카드 안 보조 정보 상자 */
  bgSubtle: palette.gray25,
  /** 중립 배지·빈 구역 타일 등 연한 회색 면 */
  bgNeutralSoft: palette.gray100,
  /**
   * 세그먼트 컨트롤 트랙. 화면 배경(bgApp)과 거의 같은 색이면 바로 보이지 않아 한 단계 진하게 둔다.
   * 시안 값(grey100)과 다르다 — 디자이너 확인 필요.
   */
  bgSegmentTrack: palette.gray200,
  /** 카메라 뷰파인더 배경 (카메라가 뜨기 전·권한 없음) */
  bgScanner: palette.ink950,
  /** 단색 브랜드 면 (주요 버튼·내 말풍선·전송 버튼·안 읽음 배지) */
  bgBrand: palette.orange500,
  /** 요약 카드 그라디언트 시작·끝. 위에 먹색 글자를 쓴다. */
  bgSoftStart: palette.yellow400,
  bgSoftEnd: palette.orange550,
  /** 로그인 화면 배경 시작 색. 아래로 갈수록 bgApp 이 된다. */
  bgGlowStart: palette.orange400,
  /** 브랜드 그라디언트 시작·끝 (Figma 브랜드 채움) */
  bgBrandStart: palette.orange500,
  bgBrandEnd: palette.orange600,
  borderDefault: palette.gray200,
  borderBrand: palette.orange300,
  /** 강조 선 (스캔 줄) */
  borderFocus: palette.orange600,
  /** 빈 구역 타일의 문자 상자 채움으로도 쓴다 (Figma color/border/strong). */
  borderStrong: palette.gray300,
  textPrimary: palette.ink900,
  textSecondary: palette.gray600,
  textTertiary: palette.gray400,
  textBrand: palette.orange700,
  textSuccess: palette.green700,
  textOnBrand: palette.ink900,
  textOnDark: palette.white,
  textOnDarkMuted: palette.gray300,
  /** 브랜드 연한 배경 위 본문 (안내 상자) */
  textBrandStrong: palette.orange800,
  iconStrong: palette.ink800,
  textDanger: palette.red600,
  /** `bgWarningSoft` 위 글자. 디자이너 확인 필요 */
  textWarning: palette.amber700,
} as const;

export type ColorTokens = { readonly [K in keyof typeof lightColors]: string };
export type ColorToken = keyof ColorTokens;

/** 다크 시안이 아직 없어 라이트와 같은 값을 쓴다. 시안이 나오면 여기 값만 바꾼다. */
export const darkColors: ColorTokens = lightColors;
