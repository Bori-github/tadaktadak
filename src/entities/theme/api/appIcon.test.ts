import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';

import { applyThemeAppIcon } from './appIcon';

let mockIconName: string | null = null;
let mockSetError: Error | null = null;
const mockSetIconNames: (string | null)[] = [];
const mockAppliedIconNames: (string | null)[] = [];
let mockHasAppIconModule = true;
let mockApplyError: Error | null = null;

jest.mock('@modules/app-icon', () => ({
  get appIcon() {
    if (!mockHasAppIconModule) return null;

    return {
      apply: async (name: string | null) => {
        if (mockApplyError) throw mockApplyError;
        mockAppliedIconNames.push(name);
      },
    };
  },
}));

jest.mock('expo-alternate-app-icons', () => ({
  getAppIconName: () => mockIconName,
  setAlternateAppIcon: async (name: string | null) => {
    if (mockSetError) throw mockSetError;
    mockSetIconNames.push(name);
    mockIconName = name;
    return name;
  },
}));

describe('표시 테마에 맞춰 앱 아이콘 변경', () => {
  beforeEach(() => {
    mockIconName = null;
    mockSetError = null;
    mockSetIconNames.length = 0;
    mockAppliedIconNames.length = 0;
    mockHasAppIconModule = true;
    mockApplyError = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Android', () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, 'OS', 'android');
    });

    it.each([
      { label: '겨울', theme: 'winter', expected: 'Winter' },
      { label: '모닥불', theme: 'campfire', expected: null },
    ] as const)('`appIcon.apply`로 $label 테마의 앱 아이콘으로 변경한다', async ({ theme, expected }) => {
      await applyThemeAppIcon(theme);

      expect(mockAppliedIconNames).toEqual([expected]);
      expect(mockSetIconNames).toEqual([]);
    });

    it('앱 아이콘 변경에 실패해도 에러를 전파하지 않는다', async () => {
      mockApplyError = new Error('변경 거부');

      await expect(applyThemeAppIcon('winter')).resolves.toBeUndefined();
    });

    it('앱 아이콘 모듈이 없으면 변경하지 않는다', async () => {
      mockHasAppIconModule = false;

      await expect(applyThemeAppIcon('winter')).resolves.toBeUndefined();
      expect(mockSetIconNames).toEqual([]);
    });
  });

  it.each([
    { label: '겨울', theme: 'winter', current: null, expected: 'Winter' },
    { label: '모닥불', theme: 'campfire', current: 'Winter', expected: null },
  ] as const)('$label 테마의 앱 아이콘으로 변경한다', async ({ theme, current, expected }) => {
    mockIconName = current;

    await applyThemeAppIcon(theme);

    expect(mockSetIconNames).toEqual([expected]);
  });

  it('표시 중인 앱 아이콘이 테마 아이콘과 같으면 변경하지 않는다', async () => {
    mockIconName = 'Winter';

    await applyThemeAppIcon('winter');

    expect(mockSetIconNames).toEqual([]);
  });

  it('앱 아이콘 변경에 실패해도 에러를 전파하지 않는다', async () => {
    mockSetError = new Error('변경 거부');

    await expect(applyThemeAppIcon('winter')).resolves.toBeUndefined();
  });
});
