import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { createDismissibleNotice } from './notice';

const STORAGE_KEY = 'exampleDismissed';

const mockStored: Record<string, string> = {};
const mockFailure = { get: false, set: false };

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => {
      if (mockFailure.get) throw new Error('읽기 실패');
      return mockStored[key] ?? null;
    },
    setItem: async (key: string, value: string) => {
      if (mockFailure.set) throw new Error('저장 실패');
      mockStored[key] = value;
    },
  },
}));

/** 앱을 시작해 닫기 기록을 복원한 안내 */
const startNotice = async () => {
  const notice = createDismissibleNotice(STORAGE_KEY);
  await act(async () => {
    await notice.restore();
  });

  return notice;
};

beforeEach(() => {
  delete mockStored[STORAGE_KEY];
  mockFailure.get = false;
  mockFailure.set = false;
});

describe('`storageKey`에 닫기 기록이 없을 때만 표시하는 안내', () => {
  it('닫기 기록을 읽기 전에는 안내를 표시하지 않는다', async () => {
    const notice = createDismissibleNotice(STORAGE_KEY);

    const { result } = await renderHook(() => notice.useIsVisible());

    expect(result.current).toBe(false);
  });

  it('닫기 기록이 없으면 안내를 표시한다', async () => {
    const notice = await startNotice();

    const { result } = await renderHook(() => notice.useIsVisible());

    expect(result.current).toBe(true);
  });

  it('`dismiss` 호출 시 안내를 숨기고 다시 시작해도 표시하지 않는다', async () => {
    const first = await startNotice();
    const { result } = await renderHook(() => first.useIsVisible());

    await act(async () => {
      first.dismiss();
    });
    expect(result.current).toBe(false);

    const next = await startNotice();
    const { result: nextResult } = await renderHook(() => next.useIsVisible());
    expect(nextResult.current).toBe(false);
  });

  it('닫기 기록 읽기에 실패하면 안내를 표시하지 않는다', async () => {
    mockFailure.get = true;
    const notice = await startNotice();

    const { result } = await renderHook(() => notice.useIsVisible());

    expect(result.current).toBe(false);
  });

  it('닫기 기록 저장에 실패하면 다시 시작할 때 안내를 표시한다', async () => {
    const first = await startNotice();
    mockFailure.set = true;
    await act(async () => {
      first.dismiss();
    });

    const next = await startNotice();
    const { result } = await renderHook(() => next.useIsVisible());

    expect(result.current).toBe(true);
  });
});
