import { useLayoutEffect, useMemo, useRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** 바닥에서 이만큼(px) 안쪽이면 "바닥 근처"로 본다. */
const NEAR_BOTTOM_THRESHOLD = 80;

export interface StickToBottom {
  /** 목록의 `onContentSizeChange` 에 넘긴다. 바닥 근처였거나 직접 보낸 직후일 때만 내린다. */
  onContentSizeChange: () => void;
  /**
   * 목록의 `onLayout` 에 넘긴다. 키보드가 열려 목록 높이가 줄면 콘텐츠 크기는 그대로라
   * `onContentSizeChange` 가 불리지 않으므로, 바닥 근처였다면 여기서 다시 맨 아래로 내린다.
   */
  onLayout: (event: LayoutChangeEvent) => void;
  /** 목록의 `onScrollEndDrag`·`onMomentumScrollEnd` 에 넘긴다 — 사용자가 스크롤을 멈춘 위치를 기억한다. */
  onScrollEnd: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 다음 콘텐츠 변경 때는 위치와 상관없이 내린다(본인이 메시지를 보낼 때). */
  scrollOnNextChange: (enabled?: boolean) => void;
}

/**
 * 채팅처럼 새 항목이 아래에 붙는 목록에서, 위로 올려 이전 대화를 읽는 중에는 새 메시지가 와도 끌어내리지 않는다.
 * 위치는 사용자가 스크롤을 멈출 때만 갱신해, 코드가 내리는 도중의 위치로 판단이 바뀌지 않게 한다.
 * 돌려주는 객체는 참조가 바뀌지 않는다.
 */
export function useStickToBottom(scrollToEnd: () => void): StickToBottom {
  const isNearBottomRef = useRef(true);
  const forceRef = useRef(false);
  const heightRef = useRef<number | null>(null);
  const scrollToEndRef = useRef(scrollToEnd);
  useLayoutEffect(() => {
    scrollToEndRef.current = scrollToEnd;
  });

  return useMemo<StickToBottom>(
    () => ({
      onContentSizeChange: () => {
        if (!isNearBottomRef.current && !forceRef.current) return;
        forceRef.current = false;
        scrollToEndRef.current();
      },
      onLayout: ({ nativeEvent }) => {
        const previous = heightRef.current;
        heightRef.current = nativeEvent.layout.height;
        if (previous === null || previous === nativeEvent.layout.height) return;
        if (isNearBottomRef.current) scrollToEndRef.current();
      },
      onScrollEnd: ({ nativeEvent }) => {
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        const distance = contentSize.height - contentOffset.y - layoutMeasurement.height;
        isNearBottomRef.current = distance < NEAR_BOTTOM_THRESHOLD;
      },
      scrollOnNextChange: (enabled = true) => {
        forceRef.current = enabled;
      },
    }),
    [],
  );
}
