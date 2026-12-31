interface StoredSettingOptions<TValue> {
  /** `restore` 완료 전 값 */
  initialValue: TValue;
  load: () => Promise<TValue>;
  save: (value: TValue) => Promise<void>;
}

export interface StoredSetting<TValue> {
  get: () => TValue;
  /** `restore` 완료 여부. `load` 실패 시에도 true */
  getIsRestored: () => boolean;
  /** 값 즉시 반영. `save` 미호출 */
  apply: (value: TValue) => void;
  /** 값 즉시 반영 후 `save` 호출 */
  set: (value: TValue) => void;
  /** `load` 결과 반영. 앱 시작 시 1회 호출 */
  restore: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
}

/**
 * 영속 설정 값 하나의 외부 store. `subscribe`/`get`/`getIsRestored`는 `useSyncExternalStore` 인자로 사용
 *
 * @returns `get`/`getIsRestored`/`apply`/`set`/`restore`/`subscribe`
 */
export const createStoredSetting = <TValue>({ initialValue, load, save }: StoredSettingOptions<TValue>): StoredSetting<TValue> => {
  let value = initialValue;
  let isRestored = false;
  let setCount = 0;
  const listeners = new Set<() => void>();

  const notify = (): void => {
    listeners.forEach((listener) => {
      listener();
    });
  };

  const get = (): TValue => value;

  const getIsRestored = (): boolean => isRestored;

  const apply = (next: TValue): void => {
    setCount += 1;
    value = next;
    notify();
  };

  const set = (next: TValue): void => {
    apply(next);

    // 저장 실패 시 메모리 값만 반영. 다음 실행은 이전 저장값으로 복원
    save(next).catch(() => {});
  };

  const restore = async (): Promise<void> => {
    const setCountAtStart = setCount;

    try {
      const saved = await load();

      // 읽기 중 `apply`/`set` 호출 시 저장값 반영 생략
      if (setCount === setCountAtStart) value = saved;
    } catch {
      // 읽기 실패 시 현재 값 유지
    }

    // 값과 복원 완료 여부를 함께 변경한 뒤 1회 통지
    isRestored = true;
    notify();
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { get, getIsRestored, apply, set, restore, subscribe };
};
