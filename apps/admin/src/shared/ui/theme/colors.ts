/** Figma 변수(color/*) 원본 값. 컴포넌트에서는 아래 의미 토큰만 쓴다. */
const palette = {
  white: '#ffffff',
  white45: 'rgba(255, 255, 255, 0.45)',
  white70: 'rgba(255, 255, 255, 0.7)',
  navy600: '#272e6e',
  navy700: '#20265a',
  navy900: '#1a1f4b',
  navy950: '#161a42',
  indigo50: '#eef0ff',
  indigo100: '#e1e5ff',
  indigo600: '#4352cf',
  slate500: '#6e7595',
  slate400: '#9aa1bf',
  red100: '#fee2e2',
  red600: '#dc2626',
  grey25: '#f7f8fd',
  grey50: '#f1f3fa',
  grey200: '#e3e6f2',
  grey300: '#cdd2e6',
  indigo500: '#4f5ed8',
  indigo700: '#3a47be',
  green100: '#dcfce7',
  green700: '#15803d',
  grey100: '#eef0f8',
  indigo200: '#a5aef2',
  indigo800: '#272f85',
  /** 경고 톤 — Figma 에 없는 값. 디자이너 확인 필요 */
  amber100: '#fef3c7',
  amber700: '#b45309',
} as const;

export const lightColors = {
  bgApp: palette.grey50,
  bgSurface: palette.white,
  /** 블러 위에 덮는 반투명 흰 면 (하단 탭 바). 시안에 없는 값 — 디자이너 확인 필요. */
  bgGlass: palette.white45,
  /** 반투명 면의 가장자리 하이라이트 */
  borderGlass: palette.white70,
  bgNavy: palette.navy700,
  bgBrandSoft: palette.indigo50,
  bgBrandSofter: palette.indigo100,
  bgSuccessSoft: palette.green100,
  bgDangerSoft: palette.red100,
  /** 오류는 아니지만 확인이 필요한 안내 (예: 이미 처리된 택배). 디자이너 확인 필요 */
  bgWarningSoft: palette.amber100,
  /** 카드 안 보조 정보 상자 */
  bgSubtle: palette.grey25,
  /** 중립 배지·빈 구역 타일 등 연한 회색 면 */
  bgNeutralSoft: palette.grey100,
  /**
   * 세그먼트 컨트롤 트랙. 화면 배경(bgApp)과 거의 같은 색이면 바로 보이지 않아 한 단계 진하게 둔다.
   * 시안 값(grey100)과 다르다 — 디자이너 확인 필요.
   */
  bgSegmentTrack: palette.grey200,
  /** 카메라 뷰파인더 배경 (카메라가 뜨기 전·권한 없음) */
  bgScanner: palette.navy900,
  /** 브랜드 버튼 그라디언트 시작·끝 (Figma Button 채움) */
  bgBrandStart: palette.indigo500,
  bgBrandEnd: palette.indigo700,
  /** 방치 1위 배지 그라디언트 시작·끝 */
  bgNavyStart: palette.navy600,
  bgNavyEnd: palette.navy950,
  borderDefault: palette.grey200,
  borderBrand: palette.indigo200,
  /** 빈 구역 타일의 문자 상자 채움으로도 쓴다 (Figma color/border/strong). */
  borderStrong: palette.grey300,
  textPrimary: palette.navy900,
  textSecondary: palette.slate500,
  textTertiary: palette.slate400,
  textBrand: palette.indigo600,
  textSuccess: palette.green700,
  textOnBrand: palette.white,
  textOnNavy: palette.white,
  textOnNavyMuted: palette.indigo200,
  /** 브랜드 연한 배경 위 본문 (안내 상자) */
  textBrandStrong: palette.indigo800,
  iconStrong: palette.navy900,
  textDanger: palette.red600,
  /** `bgWarningSoft` 위 글자. 디자이너 확인 필요 */
  textWarning: palette.amber700,
} as const;

export type ColorTokens = { readonly [K in keyof typeof lightColors]: string };
export type ColorToken = keyof ColorTokens;

/** 다크 시안이 아직 없어 라이트와 같은 값을 쓴다. 시안이 나오면 여기 값만 바꾼다. */
export const darkColors: ColorTokens = lightColors;
