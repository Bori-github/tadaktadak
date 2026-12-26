---
name: jest-test-guide
description: Jest 테스트를 작성하거나 수정할 때 사용한다. `src/`의 `*.test.ts(x)` 파일이 대상이다.
---

# Jest 테스트 작성

## 구조

```text
jest.config.js              # jest-expo 프리셋, Skia 변환 허용, setupFiles 순서
jest.setup.js               # 모든 테스트에 적용되는 전역 목
src/**/<대상>.test.ts(x)    # 테스트 파일. 대상 파일과 같은 폴더에 작성
```

## 명령어

```sh
pnpm test                     # 전체 실행
pnpm test <테스트 파일 경로>  # 파일 하나 실행
```

## 실행 방식

- `jest.setup.js`의 전역 목
  - `@react-native-async-storage/async-storage`: 패키지가 제공하는 테스트용 구현
  - `react-native-bootsplash`, `expo-alternate-app-icons`: import 시점의 네이티브 모듈 예외 방지
  - `Skia.SVG.MakeFromString`: `DOMParser`가 없어 `null` 반환으로 대체

## 작성법

### 공통 규칙

- `jest.mock` 팩토리에서 참조하는 변수 이름은 `mock`으로 시작
  - `jest.mock`이 파일 맨 위로 끌어올려져, 다른 이름의 변수는 팩토리에서 참조할 수 없음
  - `mock` 변수는 팩토리가 반환하는 함수 안에서 참조. 팩토리에서 바로 반환하면 초기화 전 접근으로 `ReferenceError`
- 상태를 변경하는 호출(타이머 진행, 리스너 호출, 응답 도착)은 `act` 안에서 실행

### 훅 기본 구조

```tsx
import { act, renderHook } from '@testing-library/react-native';
import { beforeEach, describe, expect, it } from '@jest/globals';

let mockCalls: string[] = [];

beforeEach(() => {
  mockCalls = [];
});

describe('<대상 JSDoc 첫 문장>', () => {
  it('<검증하는 동작>', async () => {
    const { result } = await renderHook(() => useTarget());

    await act(async () => {
      result.current.start();
    });

    expect(mockCalls).toEqual(['start']);
  });
});
```

### 화면 기본 구조

```tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { beforeAll, expect, it, jest } from '@jest/globals';

import { initLocalization } from '@/entities/language';
import { type RootStackParamList } from '@/shared/lib';

jest.mock('expo-localization', () => ({ useLocales: () => [{ languageCode: 'ko' }] }));

const Stack = createNativeStackNavigator<RootStackParamList>();

beforeAll(() => {
  initLocalization();
});

it('<검증하는 동작>', async () => {
  await render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="settings" component={TargetScreen} />
      </Stack.Navigator>
    </NavigationContainer>,
  );

  await fireEvent.press(screen.getByTestId('<testID>'));

  expect(screen.queryByTestId('<결과 testID>')).not.toBeNull();
});
```

### 패턴

- 시간 제어
  - `jest.useFakeTimers()`와 `jest.advanceTimersByTime()`을 `act` 안에서 호출
  - 날짜 고정은 `jest.setSystemTime()`
- 프레임 제어
  - `useFrameCallback`을 목으로 대체해 콜백을 저장하고, 테스트에서 시각을 인자로 전달해 직접 호출
- 응답 시점 제어
  - `Promise.withResolvers()`로 만든 Promise를 목의 응답으로 반환하고, 테스트에서 `resolve` 시점을 결정
- 앱 상태 변화
  - `AppState.addEventListener`를 목으로 대체해 리스너를 저장하고, `act` 안에서 `'active'` 등으로 직접 호출
- 저장값 초기화
  - 전역 AsyncStorage 목을 사용하면 `beforeEach`에서 `AsyncStorage.clear()` 호출
- 모듈 로드 시점 상태
  - `jest.isolateModules()` 안에서 `jest.requireActual()`로 대상 모듈을 다시 로드

## 주의사항

- Skia는 `jest.setup.js`에서 먼저 로드되어 테스트 파일의 `jest.mock`이 적용되지 않음
  - 필요한 메서드만 `jest.spyOn`으로 대체
- 일부러 일으키는 렌더링 에러는 React가 `console.error`로 출력
  - 그 테스트에서만 `jest.spyOn(console, 'error').mockImplementation(() => {})`로 출력 생략
