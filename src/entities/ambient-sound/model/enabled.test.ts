import { beforeEach, describe, expect, it } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';

import { loadAmbientSoundEnabled, saveAmbientSoundEnabled } from '../api/ambientSoundStorage';

import { restoreAmbientSoundEnabled, setAmbientSoundEnabled, useAmbientSoundEnabled } from './enabled';

describe('배경음 사용 여부', () => {
  // AsyncStorage와 모듈 상태를 초기화해 첫 실행 상태로 시작
  beforeEach(async () => {
    await AsyncStorage.clear();
    await restoreAmbientSoundEnabled();
  });

  it('저장값이 없으면 꺼짐이다', async () => {
    const { result } = await renderHook(() => useAmbientSoundEnabled());

    expect(result.current).toBe(false);
  });

  it('저장된 켜짐을 복원한다', async () => {
    await saveAmbientSoundEnabled(true);
    const { result } = await renderHook(() => useAmbientSoundEnabled());

    await act(async () => {
      await restoreAmbientSoundEnabled();
    });

    expect(result.current).toBe(true);
  });

  it('켜면 즉시 반영하고 AsyncStorage에 저장한다', async () => {
    const { result } = await renderHook(() => useAmbientSoundEnabled());

    await act(async () => {
      setAmbientSoundEnabled(true);
    });

    expect(result.current).toBe(true);
    expect(await loadAmbientSoundEnabled()).toBe(true);
  });
});
