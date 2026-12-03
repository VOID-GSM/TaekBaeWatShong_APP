// 테스트 전역 설정. 네이티브 모듈 목(mock)이 필요해지면 여기에 추가한다.

// AsyncStorage 는 네이티브 모듈이라 Jest 에서는 패키지가 제공하는 메모리 구현으로 바꾼다.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// SafeArea 값은 네이티브가 재서 주므로, 패키지가 제공하는 목(inset 0)으로 바꾼다.
// 화면이 Provider 없이 useSafeAreaInsets 를 불러도 테스트가 렌더되게 한다.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
