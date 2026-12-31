import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { changeMinutes, restoreMinutes, storeMinutes, useIsMinutesRestored, useMinutes } from './minutes';

// 저장값 읽기가 끝나는 시점을 테스트에서 제어해 읽기 중 상태 재현
let mockGate: Promise<void> = new Promise(() => {});
let mockRelease: () => void = () => {};
const mockStored: Record<string, string> = {};
const mockWritten: [string, string][] = [];

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => {
      await mockGate;
      return mockStored[key] ?? null;
    },
    setItem: async (key: string, value: string) => {
      mockWritten.push([key, value]);
    },
    removeItem: async () => {},
  },
}));

beforeEach(() => {
  mockWritten.length = 0;
  mockStored['timer.minutes.focus'] = '40';
  mockStored['timer.minutes.rest'] = '10';
  mockGate = new Promise((resolve) => {
    mockRelease = resolve;
  });
});

describe('타이머 시간(분) 외부 store', () => {
  // 복원 완료 여부는 모듈 상태라 되돌릴 수 없어 복원 전 상태는 파일의 첫 테스트에서만 검사
  it('저장값 읽기가 끝나면 복원이 완료된다', async () => {
    const { result } = await renderHook(() => useIsMinutesRestored());
    const restoring = restoreMinutes();

    expect(result.current).toBe(false);

    await act(async () => {
      mockRelease();
      await restoring;
    });

    expect(result.current).toBe(true);
  });

  it('읽기가 끝나기 전에 변경하면 변경한 타이머 시간이 남는다', async () => {
    const { result } = await renderHook(() => useMinutes());
    const restoring = restoreMinutes();

    await act(async () => changeMinutes('focus', 7));
    await act(async () => {
      mockRelease();
      await restoring;
    });

    expect(result.current.focus).toBe(7);
  });

  it('조작이 없으면 저장값으로 시작한다', async () => {
    const { result } = await renderHook(() => useMinutes());
    const restoring = restoreMinutes();

    await act(async () => {
      mockRelease();
      await restoring;
    });

    expect(result.current).toEqual({ focus: 40, rest: 10 });
  });

  it('변경한 타이머 시간을 화면에만 반영하고 기기에 남기지 않는다', async () => {
    const { result } = await renderHook(() => useMinutes());

    await act(async () => changeMinutes('rest', 7));

    expect(result.current.rest).toBe(7);
    expect(mockWritten).toEqual([]);
  });

  it('변경한 타이머 시간만 기기에 남기고 다른 모드는 저장하지 않는다', async () => {
    const { result } = await renderHook(() => useMinutes());

    await act(async () => storeMinutes('rest', 7));

    expect(result.current.rest).toBe(7);
    expect(mockWritten).toEqual([['timer.minutes.rest', '7']]);
  });

  it('타이머 시간이 그대로면 다시 렌더링해도 화면 값이 그대로다', async () => {
    const { result, rerender } = await renderHook(() => useMinutes());
    const before = result.current;

    await rerender({});

    expect(result.current).toBe(before);
  });

  it('같은 타이머 시간을 기기에 남기면 화면 값이 그대로다', async () => {
    const { result } = await renderHook(() => useMinutes());
    const before = result.current;

    await act(async () => storeMinutes('rest', before.rest));

    expect(result.current).toBe(before);
    expect(mockWritten).toContainEqual(['timer.minutes.rest', String(before.rest)]);
  });
});
