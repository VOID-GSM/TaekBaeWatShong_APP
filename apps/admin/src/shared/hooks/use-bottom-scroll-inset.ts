import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '../ui/theme';

/**
 * 스크롤 목록의 끝이 화면 아래를 덮는 요소 뒤에 가려지지 않게 하는 여백.
 * 탭 화면에서는 탭 레이아웃이 SafeArea 아래 inset 을 떠 있는 탭 바가 차지하는 높이로 바꿔 준다.
 *
 * `contentContainerStyle={[styles.content, inset.contentStyle]}` 처럼 기존 스타일 뒤에 합친다.
 */
export function useBottomScrollInset(base: number = spacing.lg) {
  const { bottom } = useSafeAreaInsets();

  return useMemo(
    () => ({
      contentStyle: { paddingBottom: bottom + base },
      /** iOS 스크롤 막대도 탭 바 위에서 멈추게 한다. */
      scrollIndicatorInsets: { bottom },
    }),
    [bottom, base],
  );
}
