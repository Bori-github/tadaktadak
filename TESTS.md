# 테스트

- 케이스: Notion [Test Cases](https://app.notion.com/p/qhflrnfl4324/Test-Cases-3ee426a38e86808099d2cdf9b1a39f0f)
- 회차별 결과: Notion [Test Run](https://app.notion.com/p/qhflrnfl4324/Test-Run-3ef426a38e86804699abf346a7416a5e)
- 번들 식별자: `com.boriguri.tadaktadak`

## 테스트 계층별 검증 범위

하나의 동작은 한 테스트 계층에서만 검증한다. JS에서 확인할 수 있는 결과는 Jest에서, 앱 프로세스나 OS를 거친 뒤 앱 화면에서 확인하는 흐름은 E2E 테스트에서, 실기기가 필요한 결과는 실기기 자동 테스트에서 검증한다.

| 계층         | 범위                                                          | 검증하는 것                                                                                                              | 검증하지 않는 것                                                  |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Jest 훅/함수 | 규칙                                                          | 조건, 분기, 계산 결과, 경계값, 호출 순서                                                                                 | 화면 구성, OS 결과                                                |
| Jest 화면    | 상태에 따른 조작 허용과 차단                                  | 상태별 버튼 표시/disabled 상태, 터치 후 화면 이동                                                                        | 규칙의 계산, 그림 모양, OS 결과                                   |
| E2E          | 시뮬레이터/에뮬레이터에서 앱 프로세스나 OS를 거치는 기능 흐름 | 흐름의 마지막 화면(앱 종료 후 다시 진입한 화면, 백그라운드 복귀 후 화면, 앱 데이터 삭제 후 첫 실행 화면)                 | Jest로 검증할 수 있는 결과, OS 결과, 흐름 중간의 분기와 입력 조합 |
| 실기기 자동  | 실기기가 필요한 기능 흐름                                     | 흐름의 마지막 결과(알림, 진동, Live Activity, 단축어, 백그라운드에 있는 동안 일어나는 동작, 릴리스 빌드에서만 다른 동작) | 앱 화면만으로 판정할 수 있는 결과, 흐름 중간의 분기와 입력 조합   |
| 실기기 수동  | 사람이 보고 판단하는 결과                                     | 모양, 연출, 진동 느낌                                                                                                    | 자동 테스트로 검증할 수 있는 결과                                 |

- E2E, 실기기 자동 테스트: 흐름 중 실행되는 규칙은 실행만 하고 별도로 검증하지 않음

### 계층별 작성 가이드

- Jest: `jest-test-guide` 스킬
  - 작성 절차는 `test-driven-development` 스킬
- E2E: `e2e-test-guide` 스킬
- 실기기 자동: `device-test-guide` 스킬
- 실기기 수동: Notion [Test Cases](https://app.notion.com/p/qhflrnfl4324/Test-Cases-3ee426a38e86808099d2cdf9b1a39f0f)

### Jest로 확인할 수 없는 항목

- Skia 그림: Skia 목에 CanvasKit이 포함되지 않아 Canvas 내부의 그림을 렌더링하지 않음
- 네이티브 모듈 결과: 알림, 진동, Live Activity는 목(mock)으로 대체하므로 호출 여부만 확인 가능
- 좌표 드래그: `fireGestureHandler`로 `onTouchesDown` 같은 터치 콜백을 실행할 수 없어 제스처 콜백을 직접 호출해야 함

## 테스트 코드 연결 확인

```sh
pnpm test-case:coverage
```

- 실행 시점: 실기기 테스트 코드 확인 시
- 대조 대상: Notion 활성 케이스, 실기기 테스트 코드 `# Test Cases:` 머리말의 TC ID
- 확인 대상: 실행 방법 미설정, 테스트 코드 없음 목록의 케이스
- 정리 대상: 활성 케이스가 아닌 TC ID 참조 목록. 출력된 파일의 머리말에서 TC ID 삭제 또는 수정
- 환경 변수: `.env`의 `NOTION_TOKEN`. Test Cases 데이터베이스에 연결한 Notion integration 토큰

## Android

Play 내부 테스트로 설치한 앱을 `adb`로 조작하고, 시스템 기록으로 결과를 확인한다.

- 측정 기기: Galaxy S20+(SM-G986N), Android 13

### 연결

```sh
adb devices
adb mdns services                # 목록이 비면 _adb-tls-connect 주소 확인
adb connect <IP:포트>
```

### 조작

| 동작                | 명령                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| 앱 실행             | `adb shell monkey -p com.boriguri.tadaktadak -c android.intent.category.LAUNCHER 1`                |
| 버튼 좌표           | `adb shell uiautomator dump /sdcard/ui.xml` 후 `resource-id`의 `bounds` 중심                       |
| 탭                  | `adb shell input tap <x> <y>`                                                                      |
| 백그라운드          | `adb shell input keyevent KEYCODE_HOME`                                                            |
| 앱 종료             | 최근 앱(`input keyevent KEYCODE_APP_SWITCH`)에서 앱 카드를 위로 `input swipe`. 예약 알람·알림 유지 |
| 앱 강제 종료        | `adb shell am force-stop com.boriguri.tadaktadak`                                                  |
| 알림창 열기         | `adb shell cmd statusbar expand-notifications`                                                     |
| 알림창 닫기         | `adb shell cmd statusbar collapse`                                                                 |
| 화면 캡처           | `adb exec-out screencap -p > <파일>.png`                                                           |
| 방해 금지 켜기      | `adb shell cmd notification set_dnd on`                                                            |
| 방해 금지 끄기      | `adb shell cmd notification set_dnd off`                                                           |
| 화면 깨우기         | `adb shell input keyevent KEYCODE_WAKEUP`                                                          |
| 잠금 해제           | `adb shell wm dismiss-keyguard`. 보안 잠금(PIN·패턴)은 해제 불가                                   |
| 화면 켜짐 유지 켜기 | `adb shell svc power stayon true`                                                                  |
| 화면 켜짐 유지 끄기 | `adb shell svc power stayon false`                                                                 |
| 알림 권한 끄기      | `adb shell pm revoke com.boriguri.tadaktadak android.permission.POST_NOTIFICATIONS`                |
| 알림 권한 켜기      | `adb shell pm grant com.boriguri.tadaktadak android.permission.POST_NOTIFICATIONS`                 |
| 날짜 변경           | `adb shell settings put global auto_time 0` 후 `adb shell cmd alarm set-time <밀리초>`             |
| 날짜 복원           | `adb shell cmd alarm set-time <Mac 시각 밀리초>` 후 `auto_time`을 날짜 변경 전 값으로 설정         |

`uiautomator dump`의 `resource-id`는 `testID` 값과 같다(`controls-play`, `controls-stop`, `settings`).

### 결과 확인

| 항목                 | 명령                                        | 근거                                                                                                                                    |
| -------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 설치본               | `adb shell dumpsys package <패키지>`        | `versionCode`·`versionName`이 EAS 빌드 값과 같음. `installerPackageName=com.android.vending`이면 Play 설치본                            |
| 벨소리 모드          | `adb shell dumpsys audio`                   | `Ringer mode:` 아래 `mode (external)` 값. `NORMAL` 소리, `VIBRATE` 진동, `SILENT` 무음                                                  |
| 방해 금지            | `adb shell settings get global zen_mode`    | 0 꺼짐. `set_dnd on` 직후 2                                                                                                             |
| 알림 권한            | `adb shell dumpsys package <패키지>`        | `POST_NOTIFICATIONS: granted=true` 허용, `false` 거부                                                                                   |
| 잠금 상태            | `adb shell dumpsys window`                  | `isKeyguardShowing=true`면 잠금화면 표시 중                                                                                             |
| 화면 상태            | `adb shell dumpsys power`                   | `mWakefulness=Awake` 켜짐, `Dozing`·`Asleep` 꺼짐                                                                                       |
| 화면 꺼짐 방지       | `adb shell dumpsys window windows`          | 앱 창의 `fl=` 값에 `0x80`(`FLAG_KEEP_SCREEN_ON`) 비트. 대기 `81810100`, 진행 `81810180`                                                 |
| 진행 막대            | `adb shell dumpsys notification --noredact` | `id=1` 알림의 `android.progress`(경과 초)와 `android.progressMax`(타이머 길이 초)                                                       |
| 알람 최소 간격       | `adb shell dumpsys alarm`                   | `min_futurity` 값. 앱이 예약한 알람은 이 값보다 빨리 울리지 않음. 이 기기 `+5s0ms`                                                      |
| 실시간 업데이트 알림 | `adb shell dumpsys notification --noredact` | 진행 중 `id=1 channel=live-activity` 존재. 완료 후 제거                                                                                 |
| 완료 알림            | `adb shell dumpsys notification --noredact` | `tag=completion-<끝날 시각>` 알림 존재. `when=`(밀리초)이 시작 시각 + 타이머 시간과 같음                                                |
| 완료 알림 누적       | `adb shell dumpsys notification --noredact` | 집중 완료·휴식 완료 최대 2개. 다음 집중 시작 시 이전 완료 알림 제거                                                                     |
| 진동                 | `adb shell dumpsys vibrator_manager`        | 완료 시각의 `startTime` 기록. `status`가 `cancelled*`·`ignored*`이면 재생되지 않은 진동으로 제외. 아래 표의 `opPkg`·`Usage`로 경로 구분 |
| 알림 소리            | `adb shell dumpsys notification`            | `mSoundNotificationKey`가 `null`이면 알림음 재생 없음. 진동을 낸 알림은 `mVibrateNotificationKey`에 키 기록                             |
| 소리 재생            | `adb shell dumpsys audio`                   | `playback activity as reported through PlayerBase` 로그에 완료 시각의 `new player`·`state:started` 없으면 재생 없음                     |
| 앱 아이콘            | `adb shell cmd package query-activities`    | `MainActivityDefault` 모닥불, `MainActivityWinter` 겨울. 조회 옵션은 `app-icon.sh`의 `app_icons`                                        |

| 경로                  | `opPkg`                   | `Usage`        |
| --------------------- | ------------------------- | -------------- |
| 버튼 탭               | `com.boriguri.tadaktadak` | `TOUCH`        |
| 포그라운드 집중 완료  | `com.boriguri.tadaktadak` | `MEDIA`        |
| 포그라운드 휴식 완료  | `com.boriguri.tadaktadak` | `TOUCH`        |
| 백그라운드 완료(알림) | `android`                 | `NOTIFICATION` |

### 벨소리 모드 변경

오디오 시스템 서비스(`audio`)의 벨소리 모드 메서드를 `adb shell service call`로 직접 호출해 전환한다. 볼륨 키와 `cmd media_session volume`으로는 진동에서 무음으로 전환되지 않는다.

#### 전환

| 모드 | 명령                                                          | `dumpsys audio`의 `mode (external)` |
| ---- | ------------------------------------------------------------- | ----------------------------------- |
| 소리 | `adb shell service call audio 34 i32 2 s16 com.android.shell` | `NORMAL`                            |
| 진동 | `adb shell service call audio 34 i32 1 s16 com.android.shell` | `VIBRATE`                           |
| 무음 | `adb shell service call audio 34 i32 0 s16 com.android.shell` | `SILENT`                            |

- `34`: 호출할 메서드의 번호. 아래 「기능 번호」 참고
- `i32 0|1|2`: 벨소리 모드 값. 0 무음, 1 진동, 2 소리
- `s16 com.android.shell`: 호출자 패키지 이름
- 전환 후 `adb shell dumpsys audio`의 `Ringer mode:` 아래 `mode (external)` 값으로 결과 확인

#### 현재 모드 읽기

- `adb shell service call audio 36`
- 결과 `Result: Parcel(00000000 0000000N …)`의 마지막 값 `N`이 현재 모드. 0 무음, 1 진동, 2 소리

#### 기능 번호

- `service call`의 숫자는 시스템 서비스 메서드의 Binder 트랜잭션 번호
- 측정 기기(Galaxy S20+, Android 13) 기준: 34 `setRingerModeExternal`(변경), 36 `getRingerModeExternal`(읽기)
- 번호는 AIDL 선언 순서로 정해져 OS 버전마다 다름. 예: Android 12 기준 번호(읽기 34, 변경 32)를 이 기기에 쓰면 읽기로 부른 34가 변경 메서드를 실행
- 번호가 틀리면 다른 메서드가 실행되므로, 기기나 OS를 바꾸면 아래 절차로 번호를 먼저 확인

#### 기능 번호 확인

```sh
adb pull /system/framework/framework.jar
unzip framework.jar 'classes*.dex'
for f in classes*.dex; do
  "$ANDROID_HOME"/build-tools/<버전>/dexdump -l plain "$f" \
    | LC_ALL=C grep -a -A4 -E "name +: 'TRANSACTION_(get|set)RingerModeExternal'" \
    | LC_ALL=C grep -a -E 'name|value'
done
```

- `TRANSACTION_setRingerModeExternal`의 `value`가 변경 번호, `TRANSACTION_getRingerModeExternal`의 `value`가 읽기 번호
- `LC_ALL=C`: `dexdump` 출력에 섞인 비 UTF-8 바이트로 `grep`이 멈추지 않도록 바이트 단위로 검색

### 결과 확인에 사용하면 잘못되는 값

실제 동작과 일치하지 않아 근거에서 제외하는 값. 항목마다 대체 확인 수단 작성.

- `am force-stop` 중의 완료 알림
  - 강제 종료 시 Android가 앱이 예약한 알람과 알림을 삭제
  - 강제 종료 중 완료 알림 미수신은 종료 방식에 따른 결과로, 앱 결함에서 제외
- 화면 자동 꺼짐 대기
  - 자동 꺼짐 시간이 지나면 보안 잠금이 적용되어 이후 조작 불가
  - 화면 꺼짐 방지는 「결과 확인」 표의 앱 창 `FLAG_KEEP_SCREEN_ON` 플래그로 확인
- `dumpsys vibrator_manager`의 `scale`
  - 진동 모드에서 실제 재생된 진동도 `scale: 0.00`으로 기록
  - 진동 세기·재생 여부의 근거에서 제외. 재생 여부는 「결과 확인」 표의 진동 기준으로 확인
- 상태 표시줄의 벨소리 아이콘
  - 진동 모드 아이콘과 무음 모드 아이콘의 형태가 유사해 육안 구분 불가
  - 벨소리 모드는 `dumpsys audio`의 `mode (external)`로 확인
- `settings get global mode_ringer`
  - `settings put`으로 변경 시 설정값만 바뀌고 실제 벨소리 모드는 변경되지 않음
  - 벨소리 모드는 `dumpsys audio`의 `mode (external)`로 확인

### adb로 확인 불가

adb로 판정할 수 없어 수동 확인하는 항목.

- 보안 잠금 해제
  - PIN·패턴 입력은 adb로 수행 불가
  - 보안 잠금 화면은 `screencap` 캡처 시 검은 화면이라 근거로 사용 불가
- 진동 촉감과 세기
  - `dumpsys vibrator_manager`에는 진동 요청 기록만 남고 실제 촉감·세기는 기록되지 않음
  - 기기를 든 사람이 확인

### 다른 기기 사용

아래 값은 측정 기기 기준이므로, 기기나 OS 버전이 바뀌면 다시 확인해 `scripts/device-test/android/lib.sh`에 반영한다.

| 값                         | 확인 방법                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SET_RINGER`, `GET_RINGER` | 「기능 번호 확인」 절차로 조회. 측정 기기의 번호를 그대로 쓰면 다른 메서드가 호출됨                                                                                                         |
| `DIAL_RADIUS`              | 반지름 후보마다 1분에서 5분으로 드래그한 뒤 `focus_minutes`가 5인 범위의 가운데 값을 사용. 실행 시 `DIAL_RADIUS` 환경 변수로 지정 가능                                                      |
| `close_app`의 앱 카드 탐색 | 최근 앱 화면에서 `content-desc="타닥타닥"`으로 찾으므로 시스템 언어가 한국어여야 함. 최근 앱 화면 구조가 달라 카드를 찾지 못하면 `uiautomator dump`로 카드 속성을 확인해 `close_app`을 수정 |

## iOS

XCUITest 러너 앱을 기기에 설치해 앱, 단축어 앱, 홈 화면을 조작하고, 화면 요소로 결과를 확인한다.

- 측정 기기: iPhone 12 mini, iOS 27.2.1
- 실행: `sh scripts/device-test/ios/run.sh`. 기기는 `UDID`, 팀 ID는 `DEVELOPMENT_TEAM` 환경 변수로 지정하며, 없으면 연결된 첫 기기와 `.env`의 `EXPO_APPLE_TEAM_ID`를 사용
- UI 자동화 암호는 실행 시작 시 1회 입력
- 실행 순서: 앱 삭제, 릴리즈 빌드 재설치 → `REINSTALL=1` 실행 → 일반 실행. `REINSTALL=1`은 AsyncStorage `manifest.json`이 있으면 중단

### 조작

| 동작             | 방법                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 앱 실행          | `XCUIApplication(bundleIdentifier: "com.boriguri.tadaktadak").launch()`                                                                             |
| 다른 앱 조작     | 단축어 앱 `com.apple.shortcuts`, 홈 화면과 알림 센터 `com.apple.springboard`, Spotlight `com.apple.Spotlight`                                       |
| 백그라운드       | `XCUIDevice.shared.press(.home)`                                                                                                                    |
| 타이머 시간 설정 | `run.sh`가 `set-e2e-timer-minutes.mjs --platform ios-device`로 집중/휴식 타이머 1분 저장. `devicectl`로 앱 저장 파일 교체                           |
| 알림 권한 요청   | 앱 실행 직후 시스템 요청 창의 「허용」 터치                                                                                                         |
| 단축어 실행      | 단축어 앱 보관함의 「앱」 영역에서 「타닥타닥」 화면의 실행 버튼(`play.fill`) 터치. iOS 27부터 앱 단축어는 「모든 단축어」에 표시되지 않음          |
| 저장값 변경      | 테스트가 `SEED` 출력으로 시나리오를 요청하면 `run.sh`가 실행 중에 저장값을 변경하고 앱 재실행. 시나리오는 `set-e2e-timer-minutes.mjs`의 `SCENARIOS` |
| 알림 권한 변경   | 설정 앱 검색으로 타닥타닥 앱 설정에 진입해 `NOTIFICATIONS`의 `ALLOW_NOTIFICATIONS_ID` 스위치 터치. 스위치 요소가 행 전체 너비이므로 오른쪽 끝 터치  |
| Spotlight 열기   | 홈 화면에서 `swipeDown()`                                                                                                                           |
| 알림 센터 열기   | 화면 위쪽 가장자리에서 아래로 빠르게 드래그. 열리지 않는 경우가 있어 대상 요소가 표시될 때까지 최대 3회 시도                                        |

### 결과 확인

| 확인 대상                 | 방법                                                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 단축어 Spotlight 표시     | 단축어 이름 전체로 검색. 앱 이름만 검색하면 단축어가 「더 보기」 안에 표시됨. 웹 검색 제안 셀도 라벨이 같아 식별자 `AppViewResultCell`로 구분                                |
| Live Activity             | 알림 센터에서 Live Activity 정지 버튼(라벨에 `icon-stop` 포함) 확인                                                                                                          |
| 완료 알림                 | 알림 센터 또는 완료 시점 홈 화면 배너로 확인                                                                                                                                 |
| 남은 시간                 | 알림 센터 Live Activity의 `m:ss` 라벨 중 정지 버튼 frame의 Y 범위 안 텍스트. 24시간제 알림 센터 시각(「14:34」) 제외용                                                       |
| 이미 시작한 타이머 토스트 | `start-rejected-toast`                                                                                                                                                       |
| 영어 문구                 | 단축어 앱을 `launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]`로 실행. 기기 언어는 변경하지 않음                                                       |
| 앱 새로 설치              | 앱 삭제 후 릴리즈 빌드를 다시 설치하고, 앱을 실행하기 전에 `run.sh`를 `REINSTALL=1`로 실행                                                                                   |
| 배경음 재생               | 테스트 러너의 `AVAudioSession.sharedInstance().isOtherAudioPlaying`. 배경음 재생 중 `true`, 정지 시 `false`                                                                  |
| 진동 요청                 | 별도 터미널에서 `sudo log collect --device-udid <UDID> --last 5m --output <파일>.logarchive` 후 앱 프로세스의 `AVHapticPlayerChannel sendEvents` 기록 검색. 관리자 암호 필요 |

### 겨울 테마 테스트

- 실행: `TESTS="WinterThemeUITests" sh scripts/device-test/ios/run.sh`. 메서드 하나는 `TESTS="WinterThemeUITests/test2LiveActivity"`처럼 지정하며, 여러 개는 공백으로 구분
- 날짜 조건 케이스(TC-SETTINGS-011, 014~021, 023): iOS 실기기에서 제외. Jest `themeSelection.test.ts`와 Android `theme.sh`가 확인
- 표시 중인 테마: 설정 화면 `settings-theme` 라벨
- 테마 선택 표시: 테마 행의 `isSelected`. 앱이 체크 상태를 `accessibilityState.selected`로 노출
- 타이머 화면 배경색: `XCUIScreen.main.screenshot()`의 빈 곳 4점 픽셀과 `canvas` 토큰 비교. 좌표는 화면 크기별로 iPhone 12 mini(375x812포인트), iPad Pro 11형 2세대(834x1194포인트) 기준. 토큰 값은 `run.sh`가 `TEST_RUNNER_` 환경 변수로 전달
- Live Activity 테마: 알림 센터 정지 버튼 라벨의 이미지 이름. 예: `button-round-enabled-winter, icon-stop`

### 기기 날짜를 변경하지 않는 이유

- 기기 시계를 미래로 옮기면 다른 앱의 서버 인증서 확인이 실패해 「서버 신원을 확인할 수 없음」 알림이 반복 표시됨
- 개발 빌드와 테스트 실행기의 프로비저닝 프로필 유효 기간(발급일부터 1년) 밖의 날짜에서는 앱과 테스트 실행기 실행이 거부됨
- 테스트가 중간에 실패하면 날짜 복원 단계가 실행되지 않을 수 있으며, 그 상태에서는 테스트 실행기도 실행되지 않아 기기에서 직접 복원해야 함

### XCUITest로 확인 불가

- 무음 스위치: 물리 스위치이므로 XCUITest로 조작 불가
- 진동 세기와 촉감: 로그에 요청 기록만 저장됨
