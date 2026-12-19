import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';
import { type GestureType } from 'react-native-gesture-handler';
// 렌더링 시 네이티브 모듈의 `install` 호출에서 TypeError가 발생해 패키지가 제공하는 jest 설정으로 네이티브 모듈 대체
import 'react-native-gesture-handler/jestSetup';

import { TimerScreen } from './TimerScreen';
import { type useDialDrag } from '@/widgets/dial';

import { initLocalization } from '@/entities/language';
import { type RootStackParamList } from '@/shared/lib';

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'ko' }],
}));

// import 시 react-native-worklets 초기화에서 `loadUnpackers` 미정의 예외가 발생해 패키지가 제공하는 목으로 대체
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));

jest.mock('react-native-safe-area-context', () => jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock').default);

// import 시 네이티브 모듈 클래스가 없어 `prototype` 읽기 예외 발생
jest.mock('expo-audio', () => ({
  setAudioModeAsync: async () => {},
  createAudioPlayer: () => ({ isPlaying: false, play: () => {}, pause: () => {}, remove: () => {} }),
}));

// expo-notifications는 import 시점에 Expo Go 원격 알림 경고를 출력해 enum 정의 파일만 로드
jest.mock('expo-notifications', () => jest.requireActual('expo-notifications/build/Notifications.types'));

// Skia 목에 CanvasKit이 없어 모듈 최상위의 `Skia.XYWHRect` 호출에서 예외가 발생해 Canvas 안의 그림을 렌더링하지 않음
jest.mock('./Backdrop', () => ({ Backdrop: () => null }));

/** 손잡이 드래그 제스처. 마지막 렌더링 값 */
let mockGesture: GestureType | null = null;

// `@/widgets/dial` index가 같은 예외가 발생하는 그림 모듈을 import해 그림 외의 export만 실제 구현으로 구성
jest.mock('@/widgets/dial', () => {
  const { View } = jest.requireActual<typeof ReactNative>('react-native');
  const actual = jest.requireActual<{ useDialDrag: typeof useDialDrag }>('@/widgets/dial/model/drag');

  return {
    ...jest.requireActual<object>('@/widgets/dial/lib/color'),
    ...jest.requireActual<object>('@/widgets/dial/lib/twinkle'),
    ...jest.requireActual<object>('@/widgets/dial/lib/rest'),
    ...jest.requireActual<object>('@/widgets/dial/model/ember'),
    ...jest.requireActual<object>('@/widgets/dial/ui/ReadoutButtons'),
    useDialDrag: (input: Parameters<typeof useDialDrag>[0]) => {
      const drag = actual.useDialDrag(input);

      mockGesture = drag.gesture;

      return drag;
    },
    // 선택한 타이머를 화면 트리에서 읽도록 `active`를 testID로 표시
    DialReadout: ({ active }: { active: string }) => <View testID={`dial-readout-${active}`} />,
    DialArc: () => null,
    CompletedEffect: () => null,
    Thumb: () => null,
    DialItems: () => null,
    Numerals: () => null,
    DialUnderlay: () => null,
  };
});

const Stack = createNativeStackNavigator<RootStackParamList>();

beforeAll(() => {
  initLocalization();
});

// 앞 테스트가 저장한 진행 중 세션이 복원되지 않도록 저장값 삭제
beforeEach(async () => {
  mockGesture = null;
  await AsyncStorage.clear();
});

const renderTimerScreen = async (): Promise<void> => {
  await render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="timer" component={TimerScreen} />
      </Stack.Navigator>
    </NavigationContainer>,
  );
};

const isDragEnabled = (): boolean | undefined => mockGesture?.config.enabled;

describe('진행 상태', () => {
  it('재생 버튼을 터치하면 손잡이를 드래그할 수 없다', async () => {
    await renderTimerScreen();
    expect(isDragEnabled()).toBe(true);

    await fireEvent.press(screen.getByTestId('controls-play'));

    expect(isDragEnabled()).toBe(false);
  });

  it('재생 버튼을 터치하면 타이머 숫자를 터치할 수 없다', async () => {
    await renderTimerScreen();
    expect(screen.queryByTestId('readout-focus')).not.toBeNull();

    await fireEvent.press(screen.getByTestId('controls-play'));

    expect(screen.queryByTestId('readout-focus')).toBeNull();
    expect(screen.queryByTestId('readout-rest')).toBeNull();
  });

  it('재생 버튼을 터치하면 설정 버튼이 disabled 상태가 된다', async () => {
    await renderTimerScreen();
    expect(screen.getByTestId('settings')).toBeEnabled();

    await fireEvent.press(screen.getByTestId('controls-play'));

    expect(screen.getByTestId('settings')).toBeDisabled();
  });
});

describe('정지 후 대기 상태', () => {
  it('휴식 타이머를 선택한 상태에서 재생 버튼을 터치하면 정지 후 집중 타이머가 선택된다', async () => {
    await renderTimerScreen();

    await fireEvent.press(screen.getByTestId('readout-rest'));
    await fireEvent.press(screen.getByTestId('controls-play'));
    await fireEvent.press(screen.getByTestId('controls-stop'));

    expect(screen.queryByTestId('readout-focus')).not.toBeNull();
    expect(screen.queryByTestId('dial-readout-focus')).not.toBeNull();
  });
});
