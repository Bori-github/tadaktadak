import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { useRef as mockUseRef } from 'react';
import { AppState, Vibration, type AppStateStatus } from 'react-native';
import { type HapticEvent } from '@modules/haptic-pattern';

import { useTimerSession } from './session';

import { COMPLETION_PATTERN, MINUTE_IN_MS, NOW, READY_SESSION, TIMER_DEFAULT, type TimerMode } from '@/entities/timer';

// 저장값 읽기가 끝나는 시점을 테스트가 쥐고 있어야 「읽는 도중」을 만들 수 있음
let mockRead: Promise<string | null> = new Promise(() => {});
let mockRelease: (raw: string | null) => void = () => {};
const mockWritten: string[] = [];
let mockRemovedCount = 0;
const mockPatterns: HapticEvent[][] = [];
let mockFallbackCount = 0;

// 프레임 콜백을 테스트가 직접 호출해야 포그라운드 완료가 됨
let mockOnFrame: ((frame: { timestamp: number }) => void) | null = null;
// `setActive(false)` 동안 프레임 콜백이 실행되지 않는 실제 동작 모의
let mockFrameActive = false;

// 예약과 도착 사이에 정지하는 틈을 만들려면 예약을 붙들 수 있어야 함. `null`이면 곧바로 실행
let mockPending: (() => void)[] | null = null;

// 포그라운드 복귀를 테스트에서 직접 생성해야 함
const mockAppStateListeners: ((state: AppStateStatus) => void)[] = [];

// jest-expo가 `currentState`를 함수로 모의함. 실제 React Native는 문자열이라 문자열을 주도록 되돌림
let mockAppState = 'active';

Object.defineProperty(AppState, 'currentState', { configurable: true, get: () => mockAppState });

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: () => mockRead,
    setItem: async (_key: string, value: string) => {
      mockWritten.push(value);
    },
    removeItem: async () => {
      mockRemovedCount += 1;
    },
  },
}));

// Jest에는 UI 스레드가 없음
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (initial: unknown) => mockUseRef({ value: initial }).current,
  useFrameCallback: (callback: (frame: { timestamp: number }) => void) => {
    mockOnFrame = (frame) => {
      if (mockFrameActive) callback(frame);
    };

    // 렌더링마다 새 객체면 `setActive` 이펙트가 매번 다시 실행되어 의존성 누락이 드러나지 않음
    return mockUseRef({
      setActive: (active: boolean) => {
        mockFrameActive = active;
      },
    }).current;
  },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) => {
    if (mockPending === null) callback(...args);
    else mockPending.push(() => callback(...args));
  },
  scheduleOnUI: (callback: () => void) => callback(),
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async () => {},
  deactivateKeepAwake: async () => {},
}));
let mockPlayRejects = false;

// `StopTimerIntent`가 저장한 `endsAt`. 읽으면 제거되는 `consumeStoppedEndsAt` 동작을 모의
let mockStoppedEndsAt: number | null = null;
// Android처럼 네이티브 모듈이 없는 빌드
let mockHasLiveActivityModule = true;
// `StartFocusTimerIntent`가 저장한 시작 요청. 읽으면 제거되는 `consumeStartRequested` 동작을 모의
let mockStartRequested = false;
// 네이티브가 보내는 이벤트를 테스트가 직접 발생시킴
const mockStoppedListeners: (() => void)[] = [];
const mockStartRequestedListeners: (() => void)[] = [];

jest.mock('@modules/live-activity', () => ({
  get liveActivity() {
    if (!mockHasLiveActivityModule) return null;

    return {
      consumeStoppedEndsAt: () => {
        const endsAt = mockStoppedEndsAt;

        mockStoppedEndsAt = null;

        return endsAt;
      },
      consumeStartRequested: () => {
        const requested = mockStartRequested;

        mockStartRequested = false;

        return requested;
      },
      addListener: (event: string, listener: () => void) => {
        const listeners = event === 'onStopped' ? mockStoppedListeners : mockStartRequestedListeners;

        listeners.push(listener);

        return {
          remove: () => {
            const index = listeners.indexOf(listener);

            if (index !== -1) listeners.splice(index, 1);
          },
        };
      },
    };
  },
}));

jest.mock('@modules/haptic-pattern', () => ({
  hapticPattern: {
    playAsync: async (events: HapticEvent[]) => {
      if (mockPlayRejects) throw new Error('인자 변환 실패');

      mockPatterns.push(events);
    },
  },
}));

const requireFrameCallback = () => {
  if (mockOnFrame === null) throw new Error('프레임 콜백이 등록되지 않음');

  return mockOnFrame;
};

const STORED_PAUSED = JSON.stringify({ phase: 'paused', mode: 'rest', startedAt: NOW, pausedRemainingMs: 90_000 });

/** 저장값을 아직 읽지 못한 상태의 화면 */
const renderBeforeRead = () => renderHook(() => useTimerSession({ settingMinutes: TIMER_DEFAULT }));

/** 완료를 만드는 저장값의 끝날 시각이 지금보다 앞선 정도 (밀리초) */
const COMPLETED_BEFORE_MS = 1000;

/** 완료를 만드는 저장값. 끝날 시각이 지난 진행은 읽을 때 완료가 됨 */
const storedCompleted = (mode: TimerMode, completedBeforeMs = COMPLETED_BEFORE_MS) => {
  const endsAt = Date.now() - completedBeforeMs;

  return JSON.stringify({ phase: 'running', mode, startedAt: endsAt - 25 * MINUTE_IN_MS, endsAt });
};

/** 포그라운드에서 타이머가 완료된 화면 */
const renderCompletedInForeground = async (focusMinutes: number) => {
  const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: focusMinutes, rest: 0 } }));

  await act(async () => mockRelease(null));
  await act(async () => result.current.play());

  const onFrame = requireFrameCallback();

  await act(async () => {
    onFrame({ timestamp: 0 });
    onFrame({ timestamp: focusMinutes * MINUTE_IN_MS });
  });

  return result;
};

/** 포그라운드에서 휴식 타이머가 완료된 화면. 휴식은 완료 단계를 거치지 않고 집중 대기로 돌아감 */
const renderRestCompletedInForeground = async (restMinutes: number) => {
  const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 25, rest: restMinutes } }));

  const now = Date.now();

  await act(async () => mockRelease(JSON.stringify({ phase: 'running', mode: 'rest', startedAt: now, endsAt: now + restMinutes * MINUTE_IN_MS })));

  const onFrame = requireFrameCallback();

  await act(async () => {
    onFrame({ timestamp: 0 });
    onFrame({ timestamp: restMinutes * MINUTE_IN_MS });
  });

  return result;
};

const renderCompleted = async (mode: TimerMode, settingMinutes: Record<TimerMode, number> = TIMER_DEFAULT, completedBeforeMs = COMPLETED_BEFORE_MS) => {
  const { result } = await renderHook(() => useTimerSession({ settingMinutes }));

  await act(async () => mockRelease(storedCompleted(mode, completedBeforeMs)));

  return result;
};

beforeEach(() => {
  // 지금 시각이 멈춰야 끝날 시각을 한 값으로 비교할 수 있음
  jest.useFakeTimers();

  mockWritten.length = 0;
  mockRemovedCount = 0;
  mockPatterns.length = 0;
  mockPlayRejects = false;
  mockStoppedEndsAt = null;
  mockStartRequested = false;
  mockHasLiveActivityModule = true;
  mockStoppedListeners.length = 0;
  mockStartRequestedListeners.length = 0;
  mockFallbackCount = 0;
  mockPending = null;
  mockAppState = 'active';
  jest.mocked(Vibration.vibrate).mockImplementation(() => {
    mockFallbackCount += 1;
  });
  mockAppStateListeners.length = 0;
  jest.mocked(AppState.addEventListener).mockImplementation((_type, listener) => {
    mockAppStateListeners.push(listener);

    return {
      remove: () => {
        const index = mockAppStateListeners.indexOf(listener);

        if (index !== -1) mockAppStateListeners.splice(index, 1);
      },
    };
  });
  // 남겨 두면 이번 화면이 등록에 실패했을 때 지난 화면의 콜백을 부름
  mockOnFrame = null;
  mockFrameActive = false;
  mockRead = new Promise((resolve) => {
    mockRelease = resolve;
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('저장값을 읽는 사이의 조작', () => {
  it('읽기가 끝나기 전에 play()를 호출하면 진행 상태가 남는다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => result.current.play());
    await act(async () => mockRelease(STORED_PAUSED));

    expect(result.current.session.phase).toBe('running');
  });

  it('읽기가 끝나기 전에 play()를 호출하면 진행 상태를 기기에 남긴다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => result.current.play());
    await act(async () => mockRelease(null));

    expect(mockWritten.map((value) => JSON.parse(value).phase)).toContain('running');
  });

  it('조작이 없으면 저장값으로 되돌아간다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(STORED_PAUSED));

    expect(result.current.session).toEqual({ phase: 'paused', mode: 'rest', startedAt: NOW, pausedRemainingMs: 90_000 });
  });
});

describe('저장값 읽은 뒤 맞추기', () => {
  it('읽어 온 값이 이미 끝난 휴식 타이머면 저장값을 지운다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(storedCompleted('rest')));

    expect(result.current.session).toEqual(READY_SESSION);
    expect(mockRemovedCount).toBe(1);
  });
});

describe('잠금화면 정지 버튼', () => {
  const storedRunning = (endsAt: number) => JSON.stringify({ phase: 'running', mode: 'focus', startedAt: endsAt - 25 * MINUTE_IN_MS, endsAt });

  const renderRunning = async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const { session } = result.current;

    if (session.phase !== 'running') throw new Error('play() 호출 뒤 진행 상태가 아님');

    return { result, endsAt: session.endsAt };
  };

  const returnToForeground = async () => {
    await act(async () => {
      for (const listener of mockAppStateListeners) listener('active');
    });
  };

  it('앱 밖에서 정지한 뒤 재실행하면 저장된 진행을 버리고 집중 타이머 대기가 된다', async () => {
    const endsAt = Date.now() + 25 * MINUTE_IN_MS;

    mockStoppedEndsAt = endsAt;

    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(storedRunning(endsAt)));

    expect(result.current.session).toEqual(READY_SESSION);
    expect(mockRemovedCount).toBe(1);
  });

  it('진행 중 백그라운드에서 정지하고 돌아오면 집중 타이머 대기가 된다', async () => {
    const { result, endsAt } = await renderRunning();

    mockStoppedEndsAt = endsAt;

    await returnToForeground();

    expect(result.current.session).toEqual(READY_SESSION);
  });

  it('정지 값 저장 이벤트가 오면 포그라운드 전환 없이 집중 타이머 대기가 된다', async () => {
    const { result, endsAt } = await renderRunning();

    mockStoppedEndsAt = endsAt;

    await act(async () => {
      for (const listener of mockStoppedListeners) listener();
    });

    expect(result.current.session).toEqual(READY_SESSION);
  });

  it('활성 전환과 저장 이벤트가 한 배치로 겹쳐도 대기를 유지한다', async () => {
    const { result, endsAt } = await renderRunning();

    mockStoppedEndsAt = endsAt;

    // 한쪽이 정지 값을 먼저 읽고 지우면 다른 쪽은 `null`을 읽는다. 나중 호출이 낡은 세션으로 진행을 되돌리면 안 됨
    await act(async () => {
      for (const listener of mockStoppedListeners) listener();
      for (const listener of mockAppStateListeners) listener('active');
    });

    expect(result.current.session).toEqual(READY_SESSION);
  });

  it('정지하지 않고 돌아오면 진행이 이어진다', async () => {
    const { result } = await renderRunning();

    await returnToForeground();

    expect(result.current.session.phase).toBe('running');
  });

  it('지난 타이머의 정지 값이 남아 있어도 새 진행은 이어진다', async () => {
    const { result, endsAt } = await renderRunning();

    mockStoppedEndsAt = endsAt - MINUTE_IN_MS;

    await returnToForeground();

    expect(result.current.session.phase).toBe('running');
    // 한 번 읽은 값은 지워져 다음 복귀에서 다시 읽지 않음
    expect(mockStoppedEndsAt).toBeNull();
  });

  it('저장값을 읽기 전에 play()를 호출하면 남은 정지 값이 play()로 시작한 진행을 되돌리지 않는다', async () => {
    // 시각이 멈춘 테스트라 25분 뒤로 두면 새 진행의 끝날 시각과 같아짐
    mockStoppedEndsAt = Date.now() + 10 * MINUTE_IN_MS;

    const { result } = await renderBeforeRead();

    await act(async () => result.current.play());
    await act(async () => mockRelease(null));
    await returnToForeground();

    expect(result.current.session.phase).toBe('running');
  });

  it('네이티브 모듈이 없으면 저장된 진행을 그대로 잇는다', async () => {
    mockHasLiveActivityModule = false;

    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(storedRunning(Date.now() + 25 * MINUTE_IN_MS)));

    expect(result.current.session.phase).toBe('running');
  });
});

describe('단축어 시작 요청', () => {
  const storedRunning = (endsAt: number) => JSON.stringify({ phase: 'running', mode: 'rest', startedAt: endsAt - 5 * MINUTE_IN_MS, endsAt });

  const requestStart = async () => {
    mockStartRequested = true;

    await act(async () => {
      for (const listener of mockStartRequestedListeners) listener();
    });
  };

  it('앱 종료 상태에서 요청하면 저장값을 읽은 뒤 설정한 집중 타이머 시간으로 집중 타이머 진행이 된다', async () => {
    mockStartRequested = true;

    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(null));

    expect(result.current.session).toEqual({ phase: 'running', mode: 'focus', startedAt: Date.now(), endsAt: Date.now() + TIMER_DEFAULT.focus * MINUTE_IN_MS });
    expect(mockStartRequested).toBe(false);
    expect(result.current.isStartRequestRejected).toBe(false);
  });

  it('타이머 시간(분)을 읽기 전에 요청해도 저장된 집중 타이머 시간으로 집중 타이머 진행이 된다', async () => {
    mockStartRequested = true;

    const { result, rerender } = await renderHook((props: { settingMinutes: Record<TimerMode, number>; isMinutesSettled: boolean }) => useTimerSession(props), {
      initialProps: { settingMinutes: TIMER_DEFAULT, isMinutesSettled: false },
    });

    await act(async () => mockRelease(null));
    await rerender({ settingMinutes: { focus: 1, rest: 1 }, isMinutesSettled: true });
    await act(async () => {});

    expect(result.current.session).toEqual({ phase: 'running', mode: 'focus', startedAt: Date.now(), endsAt: Date.now() + 1 * MINUTE_IN_MS });
  });

  it('타이머 시간(분)을 읽기 전에도 저장된 세션을 복원한다', async () => {
    const endsAt = Date.now() + 5 * MINUTE_IN_MS;
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: TIMER_DEFAULT, isMinutesSettled: false }));

    await act(async () => mockRelease(storedRunning(endsAt)));

    expect(result.current.session).toEqual({ phase: 'running', mode: 'rest', startedAt: endsAt - 5 * MINUTE_IN_MS, endsAt });
  });

  it('저장값이 진행 중이면 요청을 지우고 진행을 유지하며 거절을 알린다', async () => {
    const endsAt = Date.now() + 5 * MINUTE_IN_MS;

    mockStartRequested = true;

    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(storedRunning(endsAt)));

    expect(result.current.session).toEqual({ phase: 'running', mode: 'rest', startedAt: endsAt - 5 * MINUTE_IN_MS, endsAt });
    expect(mockStartRequested).toBe(false);
    expect(result.current.isStartRequestRejected).toBe(true);
  });

  it('앱이 떠 있을 때 요청 이벤트가 오면 집중 타이머 진행이 된다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(null));
    await requestStart();

    expect(result.current.session).toEqual({ phase: 'running', mode: 'focus', startedAt: Date.now(), endsAt: Date.now() + TIMER_DEFAULT.focus * MINUTE_IN_MS });
  });

  it('집중 타이머 완료 상태에서 요청하면 집중 타이머 진행이 된다', async () => {
    const result = await renderCompleted('focus', { focus: 25, rest: 0 });

    await requestStart();

    expect(result.current.session).toEqual({ phase: 'running', mode: 'focus', startedAt: Date.now(), endsAt: Date.now() + 25 * MINUTE_IN_MS });
  });

  it('일시정지 상태에서 요청하면 요청을 지우고 일시정지를 유지하며 거절을 알린다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(STORED_PAUSED));
    await requestStart();

    expect(result.current.session).toEqual({ phase: 'paused', mode: 'rest', startedAt: NOW, pausedRemainingMs: 90_000 });
    expect(mockStartRequested).toBe(false);
    expect(result.current.isStartRequestRejected).toBe(true);
  });

  it('거절 알림을 닫으면 다음 거절까지 알리지 않는다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(STORED_PAUSED));
    await requestStart();
    await act(async () => result.current.dismissStartRequestRejection());

    expect(result.current.isStartRequestRejected).toBe(false);
  });
});

describe('완료 뒤 자동 시작', () => {
  it('1초 전에 끝난 집중을 읽으면 끝난 시각부터 휴식 진행이 된다', async () => {
    const completedAt = Date.now() - COMPLETED_BEFORE_MS;
    const result = await renderCompleted('focus');

    expect(result.current.session).toEqual({ phase: 'running', mode: 'rest', startedAt: completedAt, endsAt: completedAt + TIMER_DEFAULT.rest * MINUTE_IN_MS });
  });

  it('휴식 타이머가 0분이고 1초 전에 끝난 것을 읽으면 2499밀리초까지는 완료 그대로다', async () => {
    const completedAt = Date.now() - COMPLETED_BEFORE_MS;
    const result = await renderCompleted('focus', { focus: 25, rest: 0 });

    await act(async () => {
      jest.advanceTimersByTime(2499);
    });

    expect(result.current.session).toEqual({ phase: 'completed', mode: 'focus', completedAt });
  });

  it('휴식 타이머가 0분이고 1초 전에 끝난 것을 읽으면 2500밀리초에 집중 타이머 대기가 된다', async () => {
    const result = await renderCompleted('focus', { focus: 25, rest: 0 });

    await act(async () => {
      jest.advanceTimersByTime(2500);
    });

    expect(result.current.session).toEqual(READY_SESSION);
  });

  it.each([
    { label: '3499밀리초 전에 끝난 것은 완료 그대로다', completedBeforeMs: 3499, expectedPhase: 'completed' },
    { label: '3500밀리초 전에 끝난 것은 집중 타이머 대기가 된다', completedBeforeMs: 3500, expectedPhase: 'ready' },
    { label: '한 시간 전에 끝난 것은 집중 타이머 대기가 된다', completedBeforeMs: 60 * MINUTE_IN_MS, expectedPhase: 'ready' },
  ])('휴식 타이머가 0분이면 $label', async ({ completedBeforeMs, expectedPhase }) => {
    const result = await renderCompleted('focus', { focus: 25, rest: 0 }, completedBeforeMs);

    // `setTimeout`은 0을 받아도 지금 실행 중인 코드가 끝난 뒤에 부르므로, `jest.advanceTimersByTime`으로 진행시킴
    await act(async () => {
      jest.advanceTimersByTime(0);
    });

    expect(result.current.session.phase).toBe(expectedPhase);
  });

  it('휴식 타이머가 끝나면 집중 타이머 대기가 된다', async () => {
    const result = await renderCompleted('rest');

    expect(result.current.session).toEqual(READY_SESSION);
  });
});

describe('완료 진동', () => {
  it('집중 타이머가 끝나면 집중 패턴이 나간다', async () => {
    await renderCompletedInForeground(1);

    expect(mockPatterns).toEqual([COMPLETION_PATTERN.focus]);
  });

  it('휴식 타이머가 끝나면 휴식 패턴이 나간다', async () => {
    await renderRestCompletedInForeground(1);

    expect(mockPatterns).toEqual([COMPLETION_PATTERN.rest]);
  });

  it('앱 밖에서 끝난 것을 저장값으로 읽었을 때는 울리지 않는다', async () => {
    await renderCompleted('focus');

    expect(mockPatterns).toEqual([]);
  });

  it('재생이 거절되면 시스템 진동으로 대체한다', async () => {
    mockPlayRejects = true;

    await renderCompletedInForeground(1);

    expect(mockFallbackCount).toBe(1);
  });

  it('제어센터가 덮은 상태에서 끝나면 울린다', async () => {
    mockAppState = 'inactive';

    await renderCompletedInForeground(1);

    expect(mockPatterns).toEqual([COMPLETION_PATTERN.focus]);
  });

  it('정지한 뒤 다시 play()를 호출해 끝나면 울린다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());
    await act(async () => result.current.stop());
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => {
      onFrame({ timestamp: 0 });
      onFrame({ timestamp: MINUTE_IN_MS });
    });

    expect(mockPatterns).toEqual([COMPLETION_PATTERN.focus]);
  });

  it('휴식이 이어지는 설정에서도 집중 완료 진동은 한 번만 나간다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 5 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => {
      onFrame({ timestamp: 0 });
      onFrame({ timestamp: MINUTE_IN_MS });
    });

    expect(mockPatterns).toEqual([COMPLETION_PATTERN.focus]);
  });

  it('활성 전환보다 먼저 도착한 프레임이 완료를 만들면 울리지 않는다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => onFrame({ timestamp: 0 }));

    // 돌아오는 첫 프레임은 활성 전환보다 먼저 도착함
    mockAppState = 'background';

    await act(async () => onFrame({ timestamp: MINUTE_IN_MS }));

    expect(mockPatterns).toEqual([]);
  });

  it('완료와 정지가 같은 배치에 들어와도 울리지 않는다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => {
      onFrame({ timestamp: 0 });
      onFrame({ timestamp: MINUTE_IN_MS });
      result.current.stop();
    });

    expect(mockPatterns).toEqual([]);
  });

  it('완료 예약이 도착하기 전에 정지하면 울리지 않는다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    mockPending = [];

    await act(async () => {
      onFrame({ timestamp: 0 });
      onFrame({ timestamp: MINUTE_IN_MS });
    });
    await act(async () => result.current.stop());

    const pending = mockPending;

    mockPending = null;

    await act(async () => {
      for (const run of pending) run();
    });

    expect(mockPatterns).toEqual([]);
  });
});

describe('백그라운드 복귀', () => {
  it('돌아와 완료가 된 뒤에는 이어지는 프레임이 남은 분을 덮지 않는다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 1, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => onFrame({ timestamp: 0 }));

    jest.setSystemTime(Date.now() + 2 * MINUTE_IN_MS);

    await act(async () => {
      for (const listener of mockAppStateListeners) listener('active');
    });

    const settled = result.current.remainingMinutes.value;

    await act(async () => onFrame({ timestamp: 10 }));

    expect(result.current.remainingMinutes.value).toBe(settled);
  });
});

describe('카운트다운 중인 타이머', () => {
  it('휴식이 시작되면 휴식으로 바뀐다', async () => {
    const result = await renderCompleted('focus');

    expect(result.current.countingMode.value).toBe('rest');
  });

  it('휴식 일시정지를 복구하면 휴식으로 바뀐다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(STORED_PAUSED));

    expect(result.current.countingMode.value).toBe('rest');
  });
});

describe('완료에서 play() 호출', () => {
  it('휴식 타이머가 0분이면 연출이 끝나기 전에 play()를 호출했을 때 집중 진행이 된다', async () => {
    const result = await renderCompleted('focus', { focus: 25, rest: 0 });

    await act(async () => result.current.play());

    expect(result.current.session).toEqual({
      phase: 'running',
      mode: 'focus',
      startedAt: Date.now(),
      endsAt: Date.now() + TIMER_DEFAULT.focus * MINUTE_IN_MS,
    });
  });
});

describe('일시정지와 재개', () => {
  it('타이머가 진행 상태일 때 play()를 호출하면 경과한 시간을 제외한 남은 시간으로 일시정지된다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 25, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const startedAt = Date.now();

    await act(async () => {
      jest.advanceTimersByTime(MINUTE_IN_MS);
    });
    await act(async () => result.current.play());

    expect(result.current.session).toEqual({ phase: 'paused', mode: 'focus', startedAt, pausedRemainingMs: 24 * MINUTE_IN_MS });
    expect(result.current.remainingSeconds).toBe(1440);
  });

  it('일시정지하면 시간이 경과해도 남은 시간이 유지된다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 25, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => {
      onFrame({ timestamp: 0 });
      jest.advanceTimersByTime(MINUTE_IN_MS);
      onFrame({ timestamp: MINUTE_IN_MS });
    });
    await act(async () => result.current.play());
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_IN_MS);
      onFrame({ timestamp: 2 * MINUTE_IN_MS });
    });

    expect(result.current.remainingMinutes.value).toBe(24);
  });

  it('일시정지를 재개하면 일시정지한 시점의 남은 시간부터 진행된다', async () => {
    const { result } = await renderHook(() => useTimerSession({ settingMinutes: { focus: 25, rest: 0 } }));

    await act(async () => mockRelease(null));
    await act(async () => result.current.play());
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_IN_MS);
    });
    await act(async () => result.current.play());
    await act(async () => {
      jest.advanceTimersByTime(5 * MINUTE_IN_MS);
    });
    await act(async () => result.current.play());

    const onFrame = requireFrameCallback();

    await act(async () => {
      onFrame({ timestamp: 0 });
      onFrame({ timestamp: MINUTE_IN_MS });
    });

    expect(result.current.remainingSeconds).toBe(1380);
  });
});

describe('남은 분 공유 값', () => {
  it('일시정지 저장값을 복구하면 남은 90초가 1.5분으로 담긴다', async () => {
    const { result } = await renderBeforeRead();

    await act(async () => mockRelease(STORED_PAUSED));

    expect(result.current.remainingMinutes.value).toBeCloseTo(1.5, 10);
  });
});
