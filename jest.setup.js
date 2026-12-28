const { jest } = require('@jest/globals');

// AsyncStorage는 네이티브 모듈을 찾지 못하면 import 시점에 던짐. 패키지가 함께 내는 테스트용 구현으로 바꿈
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// react-native-bootsplash는 import 시점에 TurboModuleRegistry.getEnforcing으로 네이티브 모듈을 요구해 던짐. 패키지 README의 jest 목으로 교체
jest.mock('react-native-bootsplash', () => ({
  hide: jest.fn().mockResolvedValue(),
  isVisible: jest.fn(),
  useHideAnimation: jest.fn().mockReturnValue({ container: {}, logo: { source: 0 }, brand: { source: 0 } }),
}));

// expo-alternate-app-icons는 import 시점에 네이티브 모듈이 없으면 예외 발생
jest.mock('expo-alternate-app-icons', () => ({
  getAppIconName: () => null,
  setAlternateAppIcon: async (name) => name,
}));

// 시스템 언어를 한국어로 고정. 언어 변경이 필요한 테스트에서는 파일 내에서 별도로 목을 재정의
jest.mock('expo-localization', () => ({ useLocales: () => [{ languageCode: 'ko' }] }));

// React Native 기본 AppState 목은 리스너를 저장하지 않고 `currentState`가 함수이므로, 테스트에 필요한 동작을 지원하도록 교체
jest.mock('react-native/Libraries/AppState/AppState', () => {
  const listeners = new Set();
  const AppState = {
    isAvailable: true,
    currentState: 'active',
    addEventListener: jest.fn((type, listener) => {
      // `emitAppState`는 상태 문자열을 전달하므로 `change` 리스너만 저장
      if (type === 'change') listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    }),
    removeEventListener: jest.fn(),
  };
  // 테스트에서 앱 상태 변경을 발생시키는 함수
  const emitAppState = (state) => {
    AppState.currentState = state;
    listeners.forEach((listener) => listener(state));
  };
  // 각 테스트 시작 전 `jest.setupAfterEnv.js`에서 호출
  const resetAppState = () => {
    listeners.clear();
    AppState.currentState = 'active';
  };

  return { __esModule: true, default: AppState, emitAppState, resetAppState };
});

// Skia의 jest 목에서 MakeFromString이 DOMParser를 참조해 ReferenceError. null 반환 스텁으로 교체
const skipSvgParsing = () => null;
require('@shopify/react-native-skia').Skia.SVG.MakeFromString = skipSvgParsing;
