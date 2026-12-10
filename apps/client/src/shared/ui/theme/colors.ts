/** Figma 변수(color/*) 원본 값. 컴포넌트에서는 아래 의미 토큰만 쓴다. */
const palette = {
  white: '#ffffff',
  white45: 'rgba(255, 255, 255, 0.45)',
  white70: 'rgba(255, 255, 255, 0.7)',
  white75: 'rgba(255, 255, 255, 0.75)',
  navy900Scrim: 'rgba(26, 31, 75, 0.4)',
  navy600: '#272e6e',
  navy700: '#20265a',
  navy900: '#1a1f4b',
  navy950: '#161a42',
  indigo50: '#eef0ff',
  indigo100: '#e1e5ff',
  indigo300: '#a5aef2',
  indigo600: '#4352cf',
  indigo800: '#272f85',
  slate50: '#f7f8fd',
  slate75: '#f1f3fa',
  slate100: '#eef0f8',
  slate200: '#e3e6f2',
  slate300: '#cdd2e6',
  slate400: '#9aa1bf',
  slate500: '#6e7595',
  indigo500: '#4f5ed8',
  indigo700: '#3a47be',
  red100: '#fee2e2',
  red600: '#dc2626',
  green100: '#dcfce7',
  green600: '#16a34a',
  green700: '#15803d',
  amber100: '#fef3c7',
  amber700: '#b45309',
} as const;

export const lightColors = {
  bgApp: palette.slate75,
  bgSurface: palette.white,
  /** 블러 위에 덮는 반투명 흰 면 (하단 탭 바). 시안에 없는 값 — 디자이너 확인 필요. */
  bgGlass: palette.white45,
  /** 반투명 면의 가장자리 하이라이트 */
  borderGlass: palette.white70,
  bgSubtle: palette.slate50,
  bgNeutralSoft: palette.slate100,
  bgNavy: palette.navy700,
  /** 바코드 카메라 뷰파인더. 카메라가 뜨기 전·권한 안내일 때 보인다. */
  bgScanner: palette.navy900,
  /** 바텀시트 뒤 화면을 어둡게 덮는 색. 시안에 없어 임의로 정했다. */
  bgScrim: palette.navy900Scrim,
  bgBrandSoft: palette.indigo50,
  bgBrandSofter: palette.indigo100,
  bgDangerSoft: palette.red100,
  bgSuccessSoft: palette.green100,
  bgWarningSoft: palette.amber100,
  /** 브랜드 그라디언트 시작·끝 (Figma 브랜드 채움) */
  bgBrandStart: palette.indigo500,
  bgBrandEnd: palette.indigo700,
  /** 체크된 체크박스. 시안에 없어 브랜드 아이콘 색에 맞췄다 — 디자이너 확인 필요. */
  bgControlChecked: palette.indigo600,

  textPrimary: palette.navy900,
  textSecondary: palette.slate500,
  textTertiary: palette.slate400,
  textBrand: palette.indigo600,
  textBrandStrong: palette.indigo800,
  textOnNavy: palette.white,
  /** 네이비 면 위 보조 문구 (Figma color/text/on-navy-muted) */
  textOnNavyMuted: palette.indigo300,
  textOnBrand: palette.white,
  /** 브랜드 그라데이션 위 보조 문구. Figma 에 변수 없이 rgba(255,255,255,0.75) 로 쓰였다. */
  textOnBrandMuted: palette.white75,
  textDanger: palette.red600,
  textSuccess: palette.green700,
  textWarning: palette.amber700,

  borderDefault: palette.slate200,
  borderStrong: palette.slate300,
  borderBrand: palette.indigo300,
  borderDanger: palette.red600,
  borderFocus: palette.indigo600,
  /** 카메라 화면 위 바코드 사각형 모서리 */
  borderScanFrame: palette.white,

  iconStrong: palette.navy900,
  iconDefault: palette.slate500,
  iconMuted: palette.slate400,
  iconBrand: palette.indigo600,
  iconOnBrand: palette.white,

  statusDanger: palette.red600,
  statusSuccess: palette.green600,
} as const;

export type ColorTokens = { readonly [K in keyof typeof lightColors]: string };
export type ColorToken = keyof ColorTokens;

/** 다크 시안이 아직 없어 라이트와 같은 값을 쓴다. 시안이 나오면 여기 값만 바꾼다. */
export const darkColors: ColorTokens = lightColors;

/** Figma 그라데이션 채우기 색·정지점. 방향(각도)은 요소마다 달라 `BrandSurface` 의 angle 로 넘긴다. */
export const gradients = {
  brand: { from: palette.indigo500, to: palette.indigo700, start: 0.14184, end: 0.85106 },
  navy: { from: palette.navy600, to: palette.navy950, start: 0, end: 1 },
} as const;

export type GradientToken = keyof typeof gradients;
