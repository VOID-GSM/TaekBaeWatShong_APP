import type { TextStyle } from 'react-native';

import { fontFamily } from './fonts';

/**
 * 텍스트 스타일. 이름은 Figma 스타일 이름을 따른다.
 * 크기·행간은 Figma 값 그대로이고, 굵기와 자간은 Pretendard 에 맞춰 정했다 — 디자이너 확인 필요.
 * 한글은 기본 자간이 넓어 보여 큰 글자일수록 자간을 조금씩 좁힌다(약 -1~-2%).
 */
export const typography = {
  /** 탭 화면 맨 위 큰 제목 */
  largeTitle: { fontFamily: fontFamily.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.8 },
  /** 화면 안 구역 제목 */
  sectionTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  /** 로그인 등 첫 화면 큰 제목 */
  displayTitle: { fontFamily: fontFamily.bold, fontSize: 26, lineHeight: 36, letterSpacing: -0.6 },
  displayNumber: { fontFamily: fontFamily.bold, fontSize: 32, lineHeight: 40, letterSpacing: -0.6 },
  titlePage: { fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },
  /** Figma Heading/H1 */
  headingH1: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 26, letterSpacing: -0.3 },
  headingH2: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 24, letterSpacing: -0.2 },
  bodyL: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24, letterSpacing: -0.2 },
  bodyM: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 22, letterSpacing: -0.1 },
  bodyMStrong: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18 },
  micro: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 16 },
  buttonL: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 24, letterSpacing: -0.2 },
  buttonM: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, letterSpacing: -0.1 },
  /** 택배 스캔 결과 제목 (별칭·안내). Figma 스타일 없음 — 디자이너 확인 필요. */
  displayL: { fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
