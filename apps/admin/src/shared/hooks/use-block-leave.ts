import { useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * `blocked` 동안 스와이프 뒤로가기와 Android 뒤로 버튼으로 화면을 벗어나지 못하게 한다.
 * 화면 안의 뒤로가기 버튼은 호출하는 쪽에서 같은 조건으로 막는다.
 */
export function useBlockLeave(blocked: boolean): void {
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !blocked });
    if (!blocked) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [navigation, blocked]);
}
