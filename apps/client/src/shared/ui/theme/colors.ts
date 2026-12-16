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
  ink900Scrim: 'rgba(24, 24, 27, 0.45)',
  red100: '#ffe6e6',
  red600: '#e02d2d',
  green100: '#e5f4e3',
  green600: '#4a9e5c',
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
  bgSubtle: palette.gray25,
  bgNeutralSoft: palette.gray100,
  bgDark: palette.ink800,
  /** 바코드 카메라 뷰파인더. 카메라가 뜨기 전·권한 안내일 때 보인다. */
  bgScanner: palette.ink900,
  /** 바텀시트 뒤 화면을 어둡게 덮는 색. 시안에 없어 임의로 정했다. */
  bgScrim: palette.ink900Scrim,
  /** 단색 브랜드 면 (내 말풍선·전송 버튼·안 읽음 배지) */
  bgBrand: palette.orange500,
  /** 내 말풍선 */
  bgBubbleMine: palette.orange300,
  bgBrandSoft: palette.orange50,
  bgBrandSofter: palette.orange100,
  bgDangerSoft: palette.red100,
  bgSuccessSoft: palette.green100,
  bgWarningSoft: palette.amber100,
  /** 브랜드 그라디언트 시작·끝 (Figma 브랜드 채움) */
  bgBrandStart: palette.orange500,
  bgBrandEnd: palette.orange600,
  /** 체크된 체크박스. 시안에 없어 브랜드 아이콘 색에 맞췄다 — 디자이너 확인 필요. */
  bgControlChecked: palette.orange500,

  textPrimary: palette.ink900,
  textSecondary: palette.gray600,
  textTertiary: palette.gray400,
  textBrand: palette.orange700,
  textBrandStrong: palette.orange800,
  textOnDark: palette.white,
  /** 먹색 면 위 보조 문구 (Figma color/text/on-navy-muted) */
  textOnDarkMuted: palette.gray300,
  textOnBrand: palette.ink900,
  textDanger: palette.red600,
  textSuccess: palette.green700,
  textWarning: palette.amber700,

  borderDefault: palette.gray200,
  borderStrong: palette.gray300,
  borderBrand: palette.orange300,
  borderDanger: palette.red600,
  borderFocus: palette.orange600,
  /** 카메라 화면 위 바코드 사각형 모서리 */
  borderScanFrame: palette.white,

  iconStrong: palette.ink800,
  iconDefault: palette.gray600,
  iconMuted: palette.gray400,
  iconBrand: palette.orange600,
  iconOnBrand: palette.ink900,

  statusDanger: palette.red600,
  statusSuccess: palette.green600,
} as const;

export type ColorTokens = { readonly [K in keyof typeof lightColors]: string };
export type ColorToken = keyof ColorTokens;

/** 다크 시안이 아직 없어 라이트와 같은 값을 쓴다. 시안이 나오면 여기 값만 바꾼다. */
export const darkColors: ColorTokens = lightColors;

/** Figma 그라데이션 채우기 색·정지점. 방향(각도)은 요소마다 달라 `BrandSurface` 의 angle 로 넘긴다. */
export const gradients = {
  brand: { from: palette.orange500, to: palette.orange600, start: 0.14184, end: 0.85106 },
  /** 연한 살구 → 캐릭터 무늬 색. 위에 먹색 글자를 쓴다. */
  soft: { from: palette.yellow400, to: palette.orange550, start: 0, end: 1 },
  /** 로그인 화면 배경. 위는 귤색, 아래로 갈수록 화면 배경색이 된다. */
  glow: { from: palette.orange400, to: palette.white, start: 0, end: 0.72 },
} as const;

export type GradientToken = keyof typeof gradients;
