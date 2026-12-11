// 모든 테스트에 공통으로 적용되는 준비.

// 안전 영역(노치, 홈 인디케이터) 값을 주는 Provider가 테스트에는 없다. 라이브러리가 주는 가짜 값을 쓴다.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
