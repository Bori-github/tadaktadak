import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { useCompletedEffectStartedAt } from './ember';

import { NOW, type TimerSession } from '@/entities/timer';

// `react-native-reanimated` import 시 네이티브 Worklets 모듈 예외가 발생하지 않도록 목 처리. 대상 훅은 공유 값을 사용하지 않아 빈 객체로 대체
jest.mock('react-native-reanimated', () => ({}));

const FOCUS_COMPLETED: TimerSession = { phase: 'completed', mode: 'focus', completedAt: NOW };
const REST_RUNNING: TimerSession = { phase: 'running', mode: 'rest', startedAt: NOW, endsAt: NOW + 5 * 60_000 };

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('완료 연출이 시작된 시각 (밀리초)', () => {
  it('집중 타이머가 완료되면 완료 시각을 반환한다', async () => {
    const { result } = await renderHook(() => useCompletedEffectStartedAt(FOCUS_COMPLETED));

    expect(result.current).toBe(NOW);
  });

  it('완료 연출 길이가 지나면 `null`을 반환한다', async () => {
    const { result } = await renderHook(() => useCompletedEffectStartedAt(FOCUS_COMPLETED));

    await act(async () => {
      jest.advanceTimersByTime(3499);
    });

    expect(result.current).toBe(NOW);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });

    expect(result.current).toBeNull();
  });

  it('기기 시각이 뒤로 조정되어도 완료 연출 길이가 지나면 `null`을 반환한다', async () => {
    const { result } = await renderHook(() => useCompletedEffectStartedAt(FOCUS_COMPLETED));

    jest.setSystemTime(NOW - 100);

    await act(async () => {
      jest.advanceTimersByTime(3500);
    });

    expect(result.current).toBe(NOW);

    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    expect(result.current).toBeNull();
  });

  it('완료 연출 길이가 지난 완료 상태로 시작하면 한 번도 완료 시각을 반환하지 않는다', async () => {
    jest.setSystemTime(NOW + 3500);
    const rendered: (number | null)[] = [];

    await renderHook(() => {
      const startedAt = useCompletedEffectStartedAt(FOCUS_COMPLETED);
      rendered.push(startedAt);

      return startedAt;
    });

    await act(async () => {
      jest.advanceTimersByTime(0);
    });

    expect(rendered.every((startedAt) => startedAt === null)).toBe(true);
  });

  it('집중 타이머 완료에서 휴식 타이머 진행으로 전환되어도 완료 시각에서 완료 연출 길이가 지나면 `null`을 반환한다', async () => {
    const { result, rerender } = await renderHook(({ session }: { session: TimerSession }) => useCompletedEffectStartedAt(session), { initialProps: { session: FOCUS_COMPLETED } });

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await rerender({ session: REST_RUNNING });

    expect(result.current).toBe(NOW);

    await act(async () => {
      jest.advanceTimersByTime(2500);
    });

    expect(result.current).toBeNull();
  });
});
