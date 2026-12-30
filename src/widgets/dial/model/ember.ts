import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { completedEffectRemainingMs, completedEffectStartedAt, type TimerSession } from '@/entities/timer';

/** 시작 시각 미설정 값. 첫 프레임에서 기기 가동 시간으로 설정 */
const NOT_STARTED = -1;

/**
 * 완료 연출 시작 후 경과 시간 (밀리초). 프레임마다 갱신
 *
 * @param effectStartedAt - 완료 연출 시작 시각 (밀리초). `null`이면 갱신 정지
 * @returns 경과 시간 공유 값. 백그라운드 경과 시간 포함
 */
export const useCompletedEffectElapsed = (effectStartedAt: number | null): SharedValue<number> => {
  // 연출 도중 다시 마운트돼도 첫 프레임이 경과 0으로 그려지지 않도록 지금 경과 시간으로 시작
  const elapsed = useSharedValue(() => (effectStartedAt === null ? 0 : Date.now() - effectStartedAt));
  const frameStartedAt = useSharedValue(NOT_STARTED);

  const clock = useFrameCallback((frame) => {
    'worklet';
    if (frameStartedAt.value === NOT_STARTED) frameStartedAt.value = frame.timestamp - elapsed.value;

    elapsed.value = frame.timestamp - frameStartedAt.value;
  }, false);

  useEffect(() => {
    // 백그라운드 경과 시간 반영을 위해 첫 프레임 전 초기화
    frameStartedAt.set(NOT_STARTED);
    elapsed.set(effectStartedAt === null ? 0 : Date.now() - effectStartedAt);
    clock.setActive(effectStartedAt !== null);
  }, [clock, effectStartedAt, elapsed, frameStartedAt]);

  return elapsed;
};

/**
 * 완료 연출이 시작된 시각 (밀리초). `DESIGN.md` §9 완료
 *
 * @param session - 현재 타이머 세션 값
 * @returns 연출이 진행되는 동안 시작 시각, 끝났거나 없으면 `null`
 */
export const useCompletedEffectStartedAt = (session: TimerSession): number | null => {
  const start = completedEffectStartedAt(session);

  const subscribeEffectEnd = useCallback(
    (onChange: () => void) => {
      if (start === null) return () => {};

      const remainingNow = (): number => completedEffectRemainingMs({ startedAt: start, now: Date.now() });

      // 타이머 시계와 기기 시각이 어긋나 일찍 실행되면 남은 시간만큼 다시 대기
      const waitForEnd = (): void => {
        const remaining = remainingNow();

        if (remaining === 0) onChange();
        else hiding = setTimeout(waitForEnd, remaining);
      };

      let hiding = setTimeout(waitForEnd, remainingNow());

      return () => clearTimeout(hiding);
    },
    [start],
  );

  const getIsEffectOver = (): boolean => start === null || completedEffectRemainingMs({ startedAt: start, now: Date.now() }) === 0;

  const isEffectOver = useSyncExternalStore(subscribeEffectEnd, getIsEffectOver);

  return isEffectOver ? null : start;
};
