import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createStoredSetting } from './storedSetting';

interface DismissibleNotice {
  /** 닫기 기록 복원. 앱 시작 시 1회 호출 */
  restore: () => Promise<void>;
  /** 안내를 숨기고 닫기 기록 저장 */
  dismiss: () => void;
  /** 표시 여부 변경 시 리렌더링됨 */
  useIsVisible: () => boolean;
}

/**
 * `storageKey`에 닫기 기록이 없을 때만 표시하는 안내
 *
 * @param storageKey - 닫기 기록의 AsyncStorage 키
 * @returns `restore`/`dismiss`/`useIsVisible`
 */
export const createDismissibleNotice = (storageKey: string): DismissibleNotice => {
  const dismissedSetting = createStoredSetting({
    // 닫기 기록을 읽기 전과 읽기 실패 시 표시하지 않도록 닫힘으로 시작
    initialValue: true,
    load: async () => (await AsyncStorage.getItem(storageKey)) === 'true',
    save: async (dismissed: boolean) => AsyncStorage.setItem(storageKey, String(dismissed)),
  });

  return {
    restore: dismissedSetting.restore,
    dismiss: () => {
      dismissedSetting.set(true);
    },
    useIsVisible: () => !useSyncExternalStore(dismissedSetting.subscribe, dismissedSetting.get),
  };
};
