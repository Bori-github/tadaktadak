import { getAppIconName, setAlternateAppIcon } from 'expo-alternate-app-icons';

import { THEMES, type ThemeId } from '../config/themes';

/**
 * 표시 테마에 맞춰 앱 아이콘 변경
 *
 * @returns 변경 완료 시 이행하는 Promise
 */
export const applyThemeAppIcon = async (theme: ThemeId): Promise<void> => {
  const icon = THEMES[theme].appIcon ?? null;

  // iOS는 변경마다 시스템 알림 표시
  if (getAppIconName() === icon) return;

  try {
    await setAlternateAppIcon(icon);
  } catch {
    // 변경 실패 시 이전 아이콘 유지. 다음 앱 시작 시 다시 시도
  }
};
