---
name: e2e-test-guide
description: E2E 테스트를 작성하거나 수정할 때 사용한다. `.maestro/`의 Maestro 플로우가 대상이다.
---

# E2E 테스트 작성

## 구조

```text
.maestro/
├── *.yaml                      # 기본 저장값으로 실행하는 플로우
├── subflows/                   # 다른 플로우가 `runFlow`로 호출하는 플로우
│   └── clear-session.yaml      # 이전 실행의 세션 정리 후 대기 상태로 시작
├── running-without-dismiss/    # 같은 이름의 저장값 시나리오로 실행하는 플로우
└── clean-install/              # `clearState`로 저장값을 삭제하고 실행하는 플로우

scripts/set-e2e-timer-minutes.mjs   # 실행 전 앱 저장값 주입. `SCENARIOS`에 시나리오 정의
```

## 명령어

```sh
pnpm e2e:ios        # iOS 시뮬레이터 전체 실행
pnpm e2e:android    # Android 에뮬레이터 전체 실행

# 플로우 하나만 실행 (저장값 주입이 필요한 플로우는 주입 스크립트를 먼저 실행)
maestro --device <기기 ID> test .maestro/<플로우>.yaml
```

- 실행 전 Metro 실행 필요

## 실행 방식

- 남은 시간은 개발 패널의 `remaining-seconds`로 조회
  - 시계판은 Skia로 렌더링되어 접근성 트리에 없음
- `remaining-seconds`는 개발 빌드에서만 조회 가능
  - 개발 패널은 개발 빌드에서만 표시됨
- 실행 순서는 `package.json`의 `e2e:ios`, `e2e:android`를 따름
- `clean-install/`은 마지막에 실행
  - `clearState`가 주입한 저장값을 삭제
- 기본 저장값
  - 집중/휴식 타이머 1분
  - 배경음 안내 툴팁 닫힘

## 플로우 작성법

### 기본 구조

```yaml
appId: com.boriguri.tadaktadak
name: <검증할 동작>
---
# 전제: <실행 전제>. <전제를 맞추는 단계>
- launchApp

- runFlow:
    file: subflows/clear-session.yaml

# 남은 시간이 매초 갱신되어 화면이 안정되지 않으므로 대기 상한을 500ms로 제한
- tapOn:
    id: 'controls-play'
    waitToSettleTimeoutMs: 500
# 아래 t는 모두 이 탭 시각(t=0) 기준

# [마감 t=30s] 집중 타이머 남은 시간이 45에서 50 사이가 될 때까지
- extendedWaitUntil:
    visible:
      id: 'remaining-seconds'
      text: '^(4[5-9]|50)$'
    timeout: 30000
```

### 작성 규칙

- `name:`에는 검증할 동작을 작성
- 첫 주석 `# 전제:`에는 실행 전제와 전제를 맞추는 단계를 작성
- 재생 터치가 아닌 시각을 기준으로 하는 마감은 `# [마감 <기준> +Ns]` 주석으로 기록
- 남은 시간은 정규식 범위로 대기
  - 단일 값이면 화면 조회 간격 사이에 그 1초가 지나 마감까지 대기한 뒤 실패
- 고정 시간 대기는 화면에 없는 id를 `optional: true`로 기다려 구현
- 고정 시간 대기에는 마감 주석 대신 대기 목적을 주석으로 기록
- 측정값(조회 소요 시간, 첫 렌더링 시간)은 측정한 플로우의 주석에 기록
- 다른 플로우는 측정값을 기록한 플로우 파일을 참조

## 새 플로우 추가 절차

1. `TESTS.md`의 「테스트 계층별 검증 범위」에서 대상 동작이 E2E 계층인지 확인
2. 플로우 작성
   - 기본 저장값과 다른 전제가 필요한 경우
     1. `SCENARIOS`에 시나리오 추가
     2. 시나리오와 같은 이름의 폴더에 플로우 작성
     3. `e2e:ios`, `e2e:android`에 저장값 주입 및 실행 단계 추가
3. `pnpm e2e:ios`, `pnpm e2e:android`를 실행해 두 플랫폼에서 통과하는지 확인

## 주의사항

- `testID` 이름을 변경하면 `.maestro/` 및 `scripts/device-test/`의 사용처를 함께 수정
- 저장값 키를 변경하면 `set-e2e-timer-minutes.mjs`의 기본 저장값과 `SCENARIOS`를 함께 수정
- Metro가 처음 번들을 만드는 시간이 첫 화면 대기 상한을 넘으면 플로우가 실패할 수 있음
  - 번들이 만들어진 뒤 다시 실행
- `clearState` 후 알림 권한 팝업이 표시되면 버튼을 직접 터치
