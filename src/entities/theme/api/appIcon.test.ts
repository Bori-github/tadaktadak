import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { applyThemeAppIcon } from './appIcon';

let mockIconName: string | null = null;
let mockSetError: Error | null = null;
const mockSetIconNames: (string | null)[] = [];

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
