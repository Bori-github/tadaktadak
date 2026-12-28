const { beforeEach, jest } = require('@jest/globals');

// 테스트 간 AppState 리스너와 상태가 유지되지 않도록 매번 초기화
beforeEach(() => {
  jest.requireMock('react-native/Libraries/AppState/AppState').resetAppState();
});
