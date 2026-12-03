/**
 * Pretendard (v1.3.9, SIL OFL 1.1 — `assets/fonts/Pretendard-OFL.txt`).
 * RN 은 커스텀 폰트의 굵기를 fontWeight 가 아니라 굵기별 fontFamily 로 고른다.
 */
export const fontFamily = {
  regular: 'Pretendard-Regular',
  medium: 'Pretendard-Medium',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
} as const;

/** `useFonts(fontAssets)` 로 앱 시작 시 로드한다. 쓰는 굵기만 번들에 넣는다. */
export const fontAssets = {
  [fontFamily.regular]: require('../../../../assets/fonts/Pretendard-Regular.otf'),
  [fontFamily.medium]: require('../../../../assets/fonts/Pretendard-Medium.otf'),
  [fontFamily.semibold]: require('../../../../assets/fonts/Pretendard-SemiBold.otf'),
  [fontFamily.bold]: require('../../../../assets/fonts/Pretendard-Bold.otf'),
};
