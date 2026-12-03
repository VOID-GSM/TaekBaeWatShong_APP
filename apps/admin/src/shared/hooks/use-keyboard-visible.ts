import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * 소프트 키보드가 떠 있는지. iOS 는 키보드가 움직이기 시작할 때(will), Android 는 다 뜬 뒤(did) 알려 준다
 * (Android 에는 will 이벤트가 없다).
 */
export function useKeyboardVisible() {
  const [visible, setVisible] = useState(() => Keyboard.isVisible());

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setVisible(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return visible;
}
