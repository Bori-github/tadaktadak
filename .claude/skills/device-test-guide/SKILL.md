---
name: device-test-guide
description: 실기기 테스트를 작성하거나 수정할 때 사용한다. `scripts/device-test/`의 Android 셸 스크립트와 iOS XCUITest가 대상이다.
---

# 실기기 테스트 작성

결과 판정 기준은 `TESTS.md`의 플랫폼별 「결과 확인」 절을 따른다.

## 구조

```text
scripts/device-test/
├── android/
│   ├── lib.sh                    # 공통 함수. 각 테스트 케이스 스크립트에서 `.` 명령으로 로드
│   └── *.sh                      # 테스트 케이스 스크립트. 스크립트 하나에서 여러 테스트 케이스 실행
└── ios/
    ├── run.sh                    # xcodebuild 실행, 저장값 주입 및 결과 수집
    └── TadakTadakUITests/
        ├── UITestSupport.swift   # 모든 테스트 클래스가 상속하는 `DeviceUITestCase`(공통 준비 및 보조 함수 제공)와 결과 출력 함수
        └── *UITests.swift        # 테스트 클래스
```

## 명령어

```sh
# Android 스크립트 하나 실행
SERIAL=<시리얼> sh scripts/device-test/android/<스크립트>.sh

# iOS 전체 실행
sh scripts/device-test/ios/run.sh
# iOS 일부 실행
TESTS="<클래스>/<메서드>" sh scripts/device-test/ios/run.sh

# Notion 테스트 케이스와 테스트 코드 연결 확인
pnpm test-case:coverage
```

## 실행 방식

### Android

- `adb`로 앱 조작
- `uiautomator` 화면 조회 및 `dumpsys` 기록을 근거로 판정
- 스크립트가 도중에 종료되면 결과 줄이 없는 테스트 케이스는 미실행
- 스크립트 종료 또는 중단 시 `restore`가 변경한 설정을 전제 조건으로 복원

### iOS

- XCUITest로 앱과 시스템 화면의 요소를 조회해 판정
- `run.sh`에서 `xcodebuild`를 한 번 실행
- 테스트가 출력한 `REPORT` 줄을 기준으로 결과 판정
  - 종료 코드는 판정에 사용하지 않음
- 아래 순서로 저장값 주입
  - 테스트 코드는 앱과 다른 프로세스에서 실행되어 앱 저장값을 직접 변경할 수 없음
  1. 테스트에서 `requestSeed(_:)`를 호출해 `SEED` 줄 출력
  2. `run.sh`가 `xcodebuild` 출력에서 `SEED` 줄을 받아 `set-e2e-timer-minutes.mjs`로 기기의 앱 저장 파일 교체
  3. `run.sh`에서 앱 재실행
  4. 테스트에서 앱 재실행을 기다린 뒤 다음 단계 진행

## 전제 조건

### 공통

- 릴리스 빌드
  - Android 개발 빌드는 개발 패널의 남은 시간이 1초마다 갱신되어 타이머 진행 중 `uiautomator` 화면 조회가 실패
- 집중/휴식 타이머 1분
  - iOS: `run.sh`가 실행 시 자동 저장
- 알림 권한 허용
- 시스템 언어 한국어
- 배경음 안내 툴팁 닫힘

### Android

- 진동 토글 켜짐
- 배경음 꺼짐
- 보안 잠금(PIN/패턴) 없음

### iOS

- 무음 모드 꺼짐
- 햅틱 설정 기본값
- 기기 잠금 해제 상태

새 전제 조건이 생기면 이 목록과 스크립트 머리말의 전제 주석을 함께 수정한다.

## 작성법

### 공통 규칙

- 화면 요소 조회에는 `testID` 사용
  - Android: `tap`, `center`
  - iOS: `element(_:)`
- 텍스트와 좌표는 런처, 최근 앱, 설정 앱 같은 시스템 화면에서만 사용
- 타이머 시간과 남은 시간은 알림이나 Live Activity에서 조회
  - 시계판은 Skia로 렌더링되어 접근성 트리에 없음

### Android 기본 구조

```sh
#!/bin/sh
# Test Cases: TC-TIMER-002
# 소요 시간: 5분
# 주의사항:
# - <변경하는 설정과 복원 방법>
. "$(dirname "$0")/lib.sh"

start_idle
tap controls-play
start=$(now_epoch)
wait_until_epoch $((start + FOCUS_DONE))
ok=0
[ "$(count_completions)" = 0 ] || ok=1
report TC-TIMER-002 $ok "완료 알림 $(count_completions)"
```

### Android 작성 규칙

- `# Test Cases:` 줄에는 스크립트가 `report`하는 TC ID를 실행 순서대로 모두 작성
  - `pnpm test-case:coverage`는 이 줄만 읽음
- 판정은 `ok=0`에서 시작하고 각 확인 결과를 `|| ok=1`로 누적
- 근거는 판정에 사용한 값을 「항목 값」 쌍으로 쉼표로 구분해 작성
  - Test Run 행에 그대로 옮길 수 있는 문구 사용
- 타이머 시간(분)은 실시간 업데이트 알림 제목(`focus_minutes`)에서 조회
- 남은 시간은 실시간 업데이트 알림의 `when`(`live_ends_at`)에서 조회
- 조회에 실패하면 빈 값 대신 종료
  - 빈 결과를 「0개」로 판정해 통과하지 않도록, `dumpsys_checked`처럼 예상한 머리말이 없으면 `exit`
- 대기는 상한이 있는 반복 조회로 작성
- 기기나 앱 설정은 `changed_*`, `cleared_app` 플래그를 설정하는 보조 함수로 변경
  - `set_airplane`, `set_ambient`는 플래그를 설정하지 않으므로 스크립트에서 `changed_airplane=1`, `changed_ambient=1`을 직접 설정
- 스크립트에서 `trap`을 다시 지정할 때는 `restore`도 함께 호출
- 같은 확인이 반복되면 스크립트 안에서 함수로 묶고 인자를 `# $1 TC ID, $2 …` 주석으로 작성
- 수동 판단이 필요한 단계는 `ask`, `prompt` 사용

### Android 보조 함수

| 분류                  | 함수                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 앱 조작               | `launch`, `start_idle`, `tap`, `drag_minutes`, `relaunch`, `close_app`, `clear_app`, `go_home`                     |
| 화면 조회             | `wait_for`, `wait_until_gone`, `visible`, `is_idle`                                                                |
| 시각                  | `now_epoch`, `now_stamp`, `wait_until_epoch`                                                                       |
| 알림, 실시간 업데이트 | `count_notifications`, `count_completions`, `live_ends_at`, `live_action`, `notification_extra`                    |
| 진동, 소리            | `vibrations_since`, `sounds_since`, `ambient_state`                                                                |
| 설정 변경             | `set_ringer`, `set_vibration`, `select_language`, `set_device_language`, `set_date`, `set_airplane`, `set_ambient` |
| 단축어                | `run_shortcut`, `shortcut_toast`                                                                                   |
| 수동 확인             | `ask`, `prompt`                                                                                                    |

### iOS 기본 구조

```swift
final class ExampleUITests: DeviceUITestCase {
    func test1StartTimer() {
        launchIdle()
        element("controls-play").tap()
        let running = isStopEnabled()
        report("TC-TIMER-020", running, "정지 버튼 \(running ? "활성" : "비활성")")
    }
}
```

### iOS 작성 규칙

- 메서드는 `testN` 순서로 작성
- 메서드마다 전제 조건을 직접 만들어 하나만 실행해도 판정 가능하도록 작성
- 전제 조건을 만들지 못하면 `report(id, result: UNMET, …)`로 출력
- TC ID는 `run.sh` 머리말의 `# Test Cases:` 줄에 추가
  - `pnpm test-case:coverage`는 Swift 파일의 주석을 읽지 않음
- 앱 저장값이 필요하면 `requestSeed(_:)`로 요청

## 새 테스트 케이스 추가 절차

1. `TESTS.md`의 「테스트 계층별 검증 범위」에서 대상 동작이 실기기 계층인지 확인
2. Notion Test Cases에 테스트 케이스 등록
3. 등록한 테스트 케이스의 `실행 방법` 설정
4. 테스트 작성
5. 플랫폼별 `# Test Cases:` 줄에 TC ID 추가
6. 새 스크립트를 `git add`한 뒤 `pnpm test-case:coverage`를 실행해 「테스트 코드 없음」 목록에 TC ID가 없는지 확인
7. 테스트를 실행해 TC ID마다 결과 줄이 출력되는지 확인

## 주의사항

- 새 Android 스크립트를 추가하면 `android-device-test` 스킬의 「자동 실행」 또는 「수동 확인이 필요한 스크립트」에 추가
- 새 iOS 저장값 시나리오는 `scripts/set-e2e-timer-minutes.mjs`의 `SCENARIOS`에 추가
- `testID` 이름을 변경하면 `scripts/device-test/` 및 `.maestro/`의 사용처를 함께 수정
- 좌표, 손잡이 반지름 같은 값은 측정 기기 기준
  - 다른 기기는 `TESTS.md`의 「다른 기기 사용」을 따름
- iOS에서는 기기 날짜를 변경하지 않음
  - 날짜 조건 테스트 케이스는 Jest와 Android에서 검증 (`TESTS.md` 「기기 날짜를 변경하지 않는 이유」)
