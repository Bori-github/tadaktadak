import { useMemo, useSyncExternalStore } from 'react';

import { loadMinutes, saveMinutes } from '../api/timerStorage';
import { TIMER_DEFAULT } from '../config/minutes';

import { TIMER_MODES, type TimerMode } from './mode';

import { createStoredSetting, type StoredSetting } from '@/shared/lib';

const createMinutesSetting = (mode: TimerMode): StoredSetting<number> =>
  createStoredSetting({
    initialValue: TIMER_DEFAULT[mode],
    load: () => loadMinutes(mode),
    save: (minutes) => saveMinutes(mode, minutes),
  });

/** 모드별 store. 저장이 자기 키에만 일어나 다른 모드의 저장값을 덮어쓰지 않음 */
const minutesSettings: Record<TimerMode, StoredSetting<number>> = {
  focus: createMinutesSetting('focus'),
  rest: createMinutesSetting('rest'),
};

const subscribeAll = (listener: () => void): (() => void) => {
  const unsubscribes = TIMER_MODES.map((mode) => minutesSettings[mode].subscribe(listener));
  return () => {
    unsubscribes.forEach((unsubscribe) => {
      unsubscribe();
    });
  };
};

const getIsAllRestored = (): boolean => TIMER_MODES.every((mode) => minutesSettings[mode].getIsRestored());

/**
 * 기기에 저장된 타이머 시간(분)을 읽어 적용. 앱 시작 시 1회 호출
 *
 * @returns 두 모드의 읽기가 끝나면 이행하는 프로미스
 */
export const restoreMinutes = async (): Promise<void> => {
  await Promise.all(TIMER_MODES.map((mode) => minutesSettings[mode].restore()));
};

/**
 * 타이머 시간(분)을 화면에만 반영. 드래그 중 스냅마다 호출
 *
 * @returns 없음
 */
export const changeMinutes = (mode: TimerMode, value: number): void => {
  minutesSettings[mode].apply(value);
};

/**
 * 타이머 시간(분)을 반영하고 기기에 저장. 드래그가 끝날 때 호출
 *
 * @returns 없음
 */
export const storeMinutes = (mode: TimerMode, value: number): void => {
  minutesSettings[mode].set(value);
};

/**
 * 타이머 시간(분) 변경과 저장값 반영 시 리렌더링됨
 *
 * @returns 집중과 휴식의 타이머 시간(분)
 */
export const useMinutes = (): Record<TimerMode, number> => {
  const focus = useSyncExternalStore(minutesSettings.focus.subscribe, minutesSettings.focus.get);
  const rest = useSyncExternalStore(minutesSettings.rest.subscribe, minutesSettings.rest.get);

  // 호출부의 useMemo와 effect 의존성이 객체 참조를 비교하므로 값이 같으면 같은 객체 유지
  return useMemo(() => ({ focus, rest }), [focus, rest]);
};

/**
 * 타이머 시간(분) 저장값 읽기 완료 시 리렌더링됨
 *
 * @returns 두 모드의 읽기가 끝났으면 true. 읽기 실패 시 기본값으로 확정되어 true
 */
export const useIsMinutesRestored = (): boolean => useSyncExternalStore(subscribeAll, getIsAllRestored);
