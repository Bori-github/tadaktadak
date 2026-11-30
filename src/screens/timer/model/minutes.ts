import { useCallback, useEffect, useRef, useState } from 'react';

import { loadMinutes, saveMinutes, TIMER_DEFAULT, type TimerMode } from '@/entities/timer';

interface StoredMinutes {
  minutes: Record<TimerMode, number>;
  /** 저장값 읽기 완료 여부. 읽기 실패 시 기본값으로 확정되어 true */
  isSettled: boolean;
  changeMinutes: (mode: TimerMode, value: number) => void;
  storeMinutes: (mode: TimerMode, value: number) => void;
}

/**
 * 기기에 남는 타이머 시간(분). `SPEC.md` 기기에 저장하는 값
 *
 * @returns 집중과 휴식의 타이머 시간(분), 화면에 반영하는 조작, 기기에 남기는 조작
 */
export const useStoredMinutes = (): StoredMinutes => {
  const [minutes, setMinutes] = useState(TIMER_DEFAULT);
  const [isSettled, setIsSettled] = useState(false);

  // 저장값을 읽거나 사용자가 바꾸면 true. 늦게 끝난 읽기가 그 사이의 조작을 덮는 것 방지
  const settled = useRef(false);

  useEffect(() => {
    // 실패하면 기본값으로 시작함
    loadMinutes()
      .then((stored) => {
        if (settled.current) return;

        settled.current = true;
        setMinutes(stored);
      })
      .catch(() => {})
      .finally(() => setIsSettled(true));
  }, []);

  const changeMinutes = useCallback((mode: TimerMode, value: number) => {
    settled.current = true;
    setMinutes((previous) => ({ ...previous, [mode]: value }));
  }, []);

  // 스냅마다 기기에 쓰지 않으려고 끌기가 끝날 때만 부름
  const storeMinutes = useCallback((mode: TimerMode, value: number) => {
    // 실패하면 다음 실행에서 이전 타이머 시간으로 시작함
    saveMinutes(mode, value).catch(() => {});
  }, []);

  return { minutes, isSettled, changeMinutes, storeMinutes };
};
