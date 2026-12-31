import { describe, expect, it } from '@jest/globals';

import { createStoredSetting } from './storedSetting';

describe('영속 설정 값 하나의 외부 store', () => {
  it('`restore` 중 `set` 호출 시 값이 초기값과 같아도 `load` 결과를 반영하지 않는다', async () => {
    let resolveLoad: (saved: boolean) => void = () => {};
    const setting = createStoredSetting({
      initialValue: false,
      load: () =>
        new Promise<boolean>((resolve) => {
          resolveLoad = resolve;
        }),
      save: async () => {},
    });

    const restoring = setting.restore();
    setting.set(true);
    setting.set(false);
    resolveLoad(true);
    await restoring;

    expect(setting.get()).toBe(false);
  });

  it('`restore` 중 `apply` 호출 시 `load` 결과를 반영하지 않는다', async () => {
    let resolveLoad: (saved: number) => void = () => {};
    const setting = createStoredSetting({
      initialValue: 0,
      load: () =>
        new Promise<number>((resolve) => {
          resolveLoad = resolve;
        }),
      save: async () => {},
    });

    const restoring = setting.restore();
    setting.apply(7);
    resolveLoad(40);
    await restoring;

    expect(setting.get()).toBe(7);
  });

  it('`set`은 값을 반영하고 `save`를 호출한다', () => {
    const saved: number[] = [];
    const setting = createStoredSetting({
      initialValue: 0,
      load: async () => 0,
      save: async (value: number) => {
        saved.push(value);
      },
    });

    setting.set(7);

    expect(setting.get()).toBe(7);
    expect(saved).toEqual([7]);
  });

  it('`apply`는 값을 반영하고 `save`를 호출하지 않는다', () => {
    const saved: number[] = [];
    const setting = createStoredSetting({
      initialValue: 0,
      load: async () => 0,
      save: async (value: number) => {
        saved.push(value);
      },
    });

    setting.apply(7);

    expect(setting.get()).toBe(7);
    expect(saved).toEqual([]);
  });

  it('`load`가 끝나면 복원이 완료된다', async () => {
    const setting = createStoredSetting({ initialValue: false, load: async () => true, save: async () => {} });

    expect(setting.getIsRestored()).toBe(false);

    await setting.restore();

    expect(setting.getIsRestored()).toBe(true);
  });

  it('`load`에 실패해도 복원이 완료된다', async () => {
    const setting = createStoredSetting({
      initialValue: false,
      load: async () => {
        throw new Error('읽기 실패');
      },
      save: async () => {},
    });

    await setting.restore();

    expect(setting.getIsRestored()).toBe(true);
  });

  it('복원을 완료한 뒤 구독자에게 통지한다', async () => {
    const setting = createStoredSetting({ initialValue: false, load: async () => true, save: async () => {} });
    const isRestoredAtNotify: boolean[] = [];
    setting.subscribe(() => {
      isRestoredAtNotify.push(setting.getIsRestored());
    });

    await setting.restore();

    expect(isRestoredAtNotify).toEqual([true]);
  });

  it('`load`에 실패해도 복원을 완료한 뒤 구독자에게 통지한다', async () => {
    const setting = createStoredSetting({
      initialValue: false,
      load: async () => {
        throw new Error('읽기 실패');
      },
      save: async () => {},
    });
    const isRestoredAtNotify: boolean[] = [];
    setting.subscribe(() => {
      isRestoredAtNotify.push(setting.getIsRestored());
    });

    await setting.restore();

    expect(isRestoredAtNotify).toEqual([true]);
  });
});
