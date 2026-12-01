# 타닥타닥

오늘도, 타닥타닥
나만의 속도로 집중하는 시간을 만들어보세요.

- [App Store에서 받기](https://apps.apple.com/app/id6811381445)
- [Google Play에서 받기](https://play.google.com/store/apps/details?id=com.boriguri.tadaktadak)

<p>
  <img src="store/ios/screenshots/ko/01-timer-setting.png" width="200">
  <img src="store/ios/screenshots/ko/02-focus-running.png" width="200">
  <img src="store/ios/screenshots/ko/03-focus-done-rest.png" width="200">
  <img src="store/ios/screenshots/ko/04-lock-screen.png" width="200">
</p>

## 실행

Node.js 22.23.2, pnpm 10 기준.

```bash
pnpm install
cp .env.example .env   # EXPO_APPLE_TEAM_ID 입력
pnpm ios               # iOS 시뮬레이터 개발 빌드
pnpm android           # Android 에뮬레이터 개발 빌드
pnpm ios:device        # iOS 실기기 개발 빌드
pnpm android:device    # Android 실기기 개발 빌드
```

## 스토리북

`src/shared/ui` 컴포넌트를 브라우저에서 확인한다.

```bash
pnpm storybook:dev     # 개발 서버, http://localhost:6006
pnpm build-storybook   # storybook-static/ 정적 빌드
```

- 스토리북 관련 파일 변경 push: Chromatic이 영향받는 스토리를 캡처해 기준 이미지와 비교하고 `UI Tests` 상태를 기록한다
- 스토리북 관련 파일 미변경 push, dependabot 브랜치: 빌드를 생략하고 `UI Tests`를 passed로 기록한다
- `main` 스토리북: https://main--6b092b6f57ce2c11edacad10.chromatic.com

## 개발 환경

| 항목           | 값                                                             |
| -------------- | -------------------------------------------------------------- |
| macOS          | 26.6.1 Tahoe                                                   |
| Xcode          | 26.6 (17F113), iOS SDK 26.5                                    |
| Android Studio | 2026.1. SDK Platform 36, Build-Tools 36.0.0, NDK 27.1.12297006 |
| Java           | Temurin 21                                                     |
| Maestro        | 2.10.0                                                         |

- Xcode 27부터 Universal 빌드가 나오지 않아, Intel인 개발용 Mac(MacBookPro16,1)에서는 Xcode 26.6이 마지막 정식 빌드다
- Android용 Expo Go에서는 `expo-notifications` 55 이상이 import 시점에 예외를 던져 앱이 뜨지 않으므로, 개발 빌드로 실행한다
- 로컬 Release 빌드는 Sentry 소스맵 업로드 단계를 거쳐 `SENTRY_AUTH_TOKEN`이 없으면 실패하므로, `.env`에 `SENTRY_DISABLE_AUTO_UPLOAD=true`를 넣고 빌드한다

### E2E

- 개발 빌드를 대상으로 한다
- iOS: `pnpm ios`로 시뮬레이터에 앱을 올리고 알림 권한 창을 한 번 허용한 뒤 `pnpm e2e:ios`를 실행한다
- Android: `pnpm android`로 에뮬레이터에 앱을 올린 뒤 `pnpm e2e:android`를 실행한다

### 설치

```sh
curl -fsSL https://get.maestro.mobile.dev | bash
brew install --cask android-studio android-commandlinetools
sdkmanager --sdk_root=$HOME/Library/Android/sdk "platform-tools" "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "emulator" "system-images;android-36;google_apis;x86_64"
avdmanager create avd -n Pixel_10 -k "system-images;android-36;google_apis;x86_64" -d pixel_10
```

설치 후 `~/.zshrc`에 아래 환경 변수를 추가한다.

```sh
export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools"
```

## 배포

스토어 배포 시 `package.json`의 `version`을 직접 수정 후 `release/X.Y` 브랜치를 기준으로 다음 스크립트를 실행한다.

```bash
pnpm deploy:ios release/X.Y       # fingerprint로 OTA와 스토어 배포를 구분해 실행
pnpm deploy:android release/X.Y
```

- fingerprint가 직전 빌드와 같으면 OTA로, 다르면 빌드해서 App Store Connect 또는 Google Play internal 트랙에 업로드

배포 후 태그 푸시를 통해 릴리즈 노트를 발행한다.

- OTA: 배포 직후
- 스토어: 두 스토어 모두 출시 후

```bash
git tag v1.0.1.1 && git push origin v1.0.1.1   # OTA
git tag v1.0.1 && git push origin v1.0.1       # 스토어
```

직접 빌드 시:

```bash
pnpm build:preview -p ios         # 등록된 기기에 설치하는 빌드
pnpm build:production -p ios      # 스토어 제출용 빌드
pnpm submit -p ios                # App Store Connect 제출
pnpm build:preview -p android
pnpm build:production -p android
```

## 시뮬레이터 언어

시스템 언어를 바꿔 현지화를 확인한다.

```bash
# 켜져 있는 시뮬레이터의 UDID
UDID=$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}')

# 언어 변경
xcrun simctl spawn $UDID defaults write -g AppleLanguages -array en-US ko-KR
xcrun simctl spawn $UDID defaults write -g AppleLocale -string en_US
xcrun simctl shutdown $UDID && xcrun simctl boot $UDID
```

- 한국어: AppleLanguages `ko-KR en-US`, AppleLocale `ko_KR`로 적용
- 시뮬레이터 재부팅 필요

## 스택

| 항목       | 값                                                             |
| ---------- | -------------------------------------------------------------- |
| 프레임워크 | Expo SDK 57, React Native 0.86                                 |
| 렌더링     | `@shopify/react-native-skia`, `react-native-reanimated`        |
| 위젯       | SwiftUI Widget Extension (`targets/`), `@bacons/apple-targets` |
| 아키텍처   | Feature-Sliced Design                                          |
| 빌드·배포  | EAS Build, EAS Submit, EAS Update                              |
