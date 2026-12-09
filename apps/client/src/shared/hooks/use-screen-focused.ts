import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * 지금 화면이 포커스돼 있는지. 탭·스택에서 다른 화면으로 가도 화면은 마운트된 채 남으므로,
 * 폴링·읽음 처리처럼 "보고 있을 때만" 해야 하는 일을 이 값으로 켜고 끈다.
 */
export function useScreenFocused(): boolean {
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  return isFocused;
}
