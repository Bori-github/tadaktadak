import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type * as React from 'react';
import * as ReactNative from 'react-native';
// 렌더링 시 네이티브 모듈의 `install` 호출에서 TypeError가 발생해 패키지가 제공하는 jest 설정으로 네이티브 모듈 대체
import 'react-native-gesture-handler/jestSetup';

import { App } from './App';

import { setAmbientSoundEnabled } from '@/entities/ambient-sound';

type MockPlayer = { isPlaying: boolean };

const mockPlayers: MockPlayer[] = [];
const mockConsentCalls: string[] = [];

jest.mock('expo-audio', () => ({
  setAudioModeAsync: async () => {},
  createAudioPlayer: () => {
    const player = {
      isPlaying: false,
      play: () => {
        player.isPlaying = true;
      },
      pause: () => {
        player.isPlaying = false;
      },
      remove: () => {},
    };
    mockPlayers.push(player);
    return player;
  },
}));

jest.mock('react-native-google-mobile-ads', () => {
  const consentInfo = { canRequestAds: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };

  return {
    AdsConsent: {
      gatherConsent: async () => {
        mockConsentCalls.push('gatherConsent');
        return consentInfo;
      },
      getConsentInfo: async () => consentInfo,
    },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
  };
});

jest.mock('expo-notifications', () => ({ setNotificationHandler: () => {} }));

// `App`의 `SafeAreaProvider`가 `initialMetrics` 없이 자식을 렌더링하지 않아 패키지가 제공하는 목으로 대체
jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock').default);

// 스플래시 종료를 테스트가 정하도록 터치하면 `onHidden`을 호출하는 버튼으로 대체
jest.mock('./ui/splash/Splash', () => {
  const { Pressable } = jest.requireActual<typeof ReactNative>('react-native');

  return { Splash: ({ onHidden }: { onHidden: () => void }) => <Pressable testID="splash" onPress={onHidden} /> };
});

jest.mock('./ui/root-error-screen/RootErrorScreen', () => {
  const { View } = jest.requireActual<typeof ReactNative>('react-native');

  return { RootErrorScreen: () => <View testID="root-error" /> };
});

// 렌더링 에러를 테스트가 일으키도록 터치하면 렌더링 중에 던지는 화면으로 대체
jest.mock('@/screens/timer', () => {
  const { Pressable } = jest.requireActual<typeof ReactNative>('react-native');
  const { useState } = jest.requireActual<typeof React>('react');

  const TimerScreen = () => {
    const [isBroken, setIsBroken] = useState(false);

    if (isBroken) throw new Error('렌더링 에러');

    return <Pressable testID="timer-break" onPress={() => setIsBroken(true)} />;
  };

  return { TimerScreen, completionNotificationBehavior: () => ({}) };
});

jest.mock('@/screens/settings', () => ({ SettingsScreen: () => null }));

// import 시 `AsyncExpiringMap`이 `setInterval`을 시작해 Jest 종료를 막아, `@sentry/react-native`가 다시 내보내는 `@sentry/react`의 `ErrorBoundary`로 대체
jest.mock('@sentry/react-native', () => ({ ErrorBoundary: jest.requireActual<{ ErrorBoundary: unknown }>('@sentry/react').ErrorBoundary }));

// jest-expo가 `currentState`를 함수로 모의함. 실제 React Native는 문자열이라 문자열을 주도록 되돌림
Object.defineProperty(ReactNative.AppState, 'currentState', { configurable: true, get: (): ReactNative.AppStateStatus => 'active' });

beforeEach(() => {
  mockPlayers.length = 0;
  mockConsentCalls.length = 0;
  setAmbientSoundEnabled(true);
});

/** 테마 복원이 끝나 스플래시가 표시된 앱 */
const renderApp = async () => {
  await render(<App />);
  await screen.findByTestId('splash');
};

describe('스플래시 종료', () => {
  it('스플래시가 끝난 뒤에 광고 동의 확인을 시작한다', async () => {
    await renderApp();

    expect(mockConsentCalls).toEqual([]);

    await fireEvent.press(screen.getByTestId('splash'));

    expect(mockConsentCalls).toEqual(['gatherConsent']);
  });
});

describe('에러 화면', () => {
  it('에러 화면이 표시되면 재생 중인 배경음을 정지한다', async () => {
    // 일부러 던진 렌더링 에러를 React가 `console.error`로 출력해 이 테스트에서만 출력 생략
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    await renderApp();
    await fireEvent.press(screen.getByTestId('splash'));

    expect(mockPlayers.map((player) => player.isPlaying)).toEqual([true]);

    await fireEvent.press(screen.getByTestId('timer-break'));
    consoleError.mockRestore();

    expect(screen.queryByTestId('root-error')).not.toBeNull();
    expect(mockPlayers.map((player) => player.isPlaying)).toEqual([false]);
  });
});
