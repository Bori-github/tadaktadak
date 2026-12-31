import { useSyncExternalStore } from 'react';

import { loadMinutes, saveMinutes } from '../api/timerStorage';
import { TIMER_DEFAULT } from '../config/minutes';

import { TIMER_MODES, type TimerMode } from './mode';

import { createStoredSetting } from '@/shared/lib';

const minutesSetting = createStoredSetting<Record<TimerMode, number>>({
  initialValue: TIMER_DEFAULT,
  load: loadMinutes,
  save: async (minutes) => {
    await Promise.all(TIMER_MODES.map((mode) => saveMinutes(mode, minutes[mode])));
  },
});

/**
 * `mode`의 타이머 시간(분)만 `value`로 변경한 객체
 *
 * @returns 값이 같으면 현재 객체. `useSyncExternalStore` 스냅숏 참조가 유지되어 리렌더링 없음
 */
const withMinutes = (mode: TimerMode, value: number): Record<TimerMode, number> => {
  const current = minutesSetting.get();
  return current[mode] === value ? current : { ...current, [mode]: value };
};

/**
 * 기기에 저장된 타이머 시간(분)을 읽어 적용. 앱 시작 시 1회 호출
 *
 * @returns 읽기가 끝나면 이행하는 프로미스
 */
export const restoreMinutes = (): Promise<void> => minutesSetting.restore();

/**
 * 타이머 시간(분)을 화면에만 반영. 드래그 중 스냅마다 호출
 *
 * @returns 없음
 */
export const changeMinutes = (mode: TimerMode, value: number): void => {
  minutesSetting.apply(withMinutes(mode, value));
};

/**
 * 타이머 시간(분)을 반영하고 기기에 저장. 드래그가 끝날 때 호출
 *
 * @returns 없음
 */
export const storeMinutes = (mode: TimerMode, value: number): void => {
  minutesSetting.set(withMinutes(mode, value));
};

/**
 * 타이머 시간(분) 변경과 저장값 반영 시 리렌더링됨
 *
 * @returns 집중과 휴식의 타이머 시간(분)
 */
export const useMinutes = (): Record<TimerMode, number> => useSyncExternalStore(minutesSetting.subscribe, minutesSetting.get);

/**
 * 타이머 시간(분) 저장값 읽기 완료 시 리렌더링됨
 *
 * @returns 읽기가 끝났으면 true. 읽기 실패 시 기본값으로 확정되어 true
 */
export const useIsMinutesRestored = (): boolean => useSyncExternalStore(minutesSetting.subscribe, minutesSetting.getIsRestored);
