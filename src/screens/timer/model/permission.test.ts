import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { type PermissionResponse, PermissionStatus } from 'expo';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useNotificationPermission } from './permission';

let mockGetPermissions: () => Promise<PermissionResponse>;
let mockRequestPermissions: () => Promise<PermissionResponse>;

// expo-notifications는 import 시점에 Expo Go 원격 알림 경고를 출력해 enum 정의 파일만 로드
jest.mock('expo-notifications', () => ({
  ...jest.requireActual<object>('expo-notifications/build/Notifications.types'),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: () => mockRequestPermissions(),
}));

// 포그라운드 복귀 이벤트를 테스트가 직접 발생시킴
const mockAppStateListeners: ((state: AppStateStatus) => void)[] = [];

const returnToForeground = async () => {
  await act(async () => {
    for (const listener of mockAppStateListeners) listener('active');
  });
};

// iOS는 한 번 거부하면 요청 창을 다시 표시하지 않아 미결정일 때만 다시 요청 가능
const permissionResponse = (status: PermissionStatus): PermissionResponse => ({
  status,
  granted: status === PermissionStatus.GRANTED,
  canAskAgain: status === PermissionStatus.UNDETERMINED,
  expires: 'never',
});

/** 테스트가 도착 시점을 정하는 권한 응답 */
const deferResponse = () => {
  const { promise, resolve } = Promise.withResolvers<PermissionResponse>();

  return { promise, resolve: (status: PermissionStatus) => resolve(permissionResponse(status)) };
};

beforeEach(() => {
  mockGetPermissions = async () => permissionResponse(PermissionStatus.UNDETERMINED);
  mockRequestPermissions = async () => permissionResponse(PermissionStatus.UNDETERMINED);
  mockAppStateListeners.length = 0;
  jest.mocked(AppState.addEventListener).mockImplementation((_type, listener) => {
    mockAppStateListeners.push(listener);

    return {
      remove: () => {
        mockAppStateListeners.splice(mockAppStateListeners.indexOf(listener), 1);
      },
    };
  });
});

describe('알림 권한 상태', () => {
  it('앱으로 돌아오면 시스템 설정에서 변경한 권한을 다시 확인해 반환한다', async () => {
    mockGetPermissions = async () => permissionResponse(PermissionStatus.DENIED);

    const { result } = await renderHook(() => useNotificationPermission());

    expect(result.current).toBe(PermissionStatus.DENIED);

    mockGetPermissions = async () => permissionResponse(PermissionStatus.GRANTED);
    await returnToForeground();

    expect(result.current).toBe(PermissionStatus.GRANTED);
  });

  it('처음 실행할 때 표시한 권한 요청 창이 닫히며 다시 확인한 권한으로 덮어쓰지 않고 창에서 선택한 권한을 반환한다', async () => {
    const request = deferResponse();
    const staleCheck = deferResponse();

    mockRequestPermissions = () => request.promise;

    const { result } = await renderHook(() => useNotificationPermission());

    // 요청 창이 표시된 동안 읽은 권한이 요청 응답보다 늦게 도착하는 경우
    mockGetPermissions = () => staleCheck.promise;
    await returnToForeground();
    await act(async () => {
      request.resolve(PermissionStatus.GRANTED);
    });
    await act(async () => {
      staleCheck.resolve(PermissionStatus.UNDETERMINED);
    });

    expect(result.current).toBe(PermissionStatus.GRANTED);
  });

  it('처음 실행할 때 표시한 권한 요청 창에 응답한 뒤에도 앱으로 돌아오면 시스템 설정에서 변경한 권한을 다시 확인해 반환한다', async () => {
    mockRequestPermissions = async () => permissionResponse(PermissionStatus.GRANTED);

    const { result } = await renderHook(() => useNotificationPermission());

    expect(result.current).toBe(PermissionStatus.GRANTED);

    mockGetPermissions = async () => permissionResponse(PermissionStatus.DENIED);
    await returnToForeground();

    expect(result.current).toBe(PermissionStatus.DENIED);
  });
});
