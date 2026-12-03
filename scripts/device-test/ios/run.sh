#!/bin/sh
# Test Cases: TC-TIMER-018, TC-TIMER-020, TC-TIMER-022, TC-TIMER-024, TC-TIMER-025, TC-TIMER-026, TC-TIMER-027, TC-TIMER-028, TC-TIMER-029, TC-TIMER-030, TC-SETTINGS-011, TC-SETTINGS-012, TC-SETTINGS-013, TC-SETTINGS-014, TC-SETTINGS-015, TC-SETTINGS-016, TC-SETTINGS-017, TC-SETTINGS-018, TC-SETTINGS-019, TC-SETTINGS-020, TC-SETTINGS-021, TC-SETTINGS-022, TC-SETTINGS-023, TC-LOCK-SCREEN-007
# 전제 조건: 개발 빌드 설치본, 알림 권한 허용, 시스템 언어 한국어, 기기 잠금 해제 상태
# 주의사항:
# - 테스트 전에 집중/휴식 타이머를 1분으로 저장. TC-TIMER-028은 휴식 타이머 0분, TC-TIMER-024는 타이머 시간 저장값 삭제 후 실행하고 끝나면 1분으로 복원
# - 실행 시작 시 기기에서 UI 자동화용 암호 입력 1회
# - TC-TIMER-030은 설정 앱에서 타닥타닥 알림을 끄고 끝나면 다시 켬
# - `REINSTALL=1`이면 앱 데이터를 삭제하고 `APP`(.app 경로, 기본은 마지막 개발 빌드)을 다시 설치한 뒤 TC-TIMER-018만 실행
#   재설치 후 첫 실행에 알림 권한 요청이 표시되어 TC-TIMER-020은 제외
# - `TESTS`로 실행할 테스트 클래스나 메서드를 공백으로 구분해 지정. 예: `TESTS="WinterThemeUITests/test2MidnightCrossing WinterThemeUITests/test4SeasonEnd"`
# - 겨울 테마 테스트는 기기 시계 대신 앱 저장값의 테마 기준 시각 보정값으로 날짜를 지정. 개발 빌드에서만 적용
set -eu

DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/../../.." && pwd)
OUT=${OUT:-$(mktemp -d)}
# 사용 가능한 첫 iOS 기기. 꺼졌거나 연결되지 않은 기기는 `tunnelState`가 `unavailable`
if [ -z "${UDID:-}" ]; then
  xcrun devicectl list devices --json-output "$OUT/devices.json" --quiet > /dev/null 2>&1 || true
  UDID=$(node -e 'const { devices = [] } = require(process.argv[1]).result ?? {}; const device = devices.find((d) => d.hardwareProperties.platform === "iOS" && d.connectionProperties.tunnelState !== "unavailable"); console.log(device?.hardwareProperties.udid ?? "")' "$OUT/devices.json" 2> /dev/null || true)
fi
TEAM=${DEVELOPMENT_TEAM:-$(sed -n 's/^EXPO_APPLE_TEAM_ID=//p' "$ROOT/.env" 2> /dev/null)}

[ -n "$UDID" ] || { echo "연결된 iOS 기기 없음" >&2; exit 1; }
[ -n "$TEAM" ] || { echo "DEVELOPMENT_TEAM 또는 .env의 EXPO_APPLE_TEAM_ID 필요" >&2; exit 1; }

seed() {
  E2E_DEVICE_ID="$UDID" node "$ROOT/scripts/set-e2e-timer-minutes.mjs" --platform ios-device "$@" > /dev/null
}

ONLY=
for test in ${TESTS:-}; do ONLY="$ONLY -only-testing:TadakTadakUITests/$test"; done
# 겨울 테마 테스트의 배경색 기준. `xcodebuild`가 `TEST_RUNNER_` 접두어를 떼고 테스트 실행기 환경 변수로 전달
TOKENS="$ROOT/src/shared/constants/colorTokens.json"
TEST_RUNNER_CAMPFIRE_CANVAS=$(node -p "require('$TOKENS').campfire.canvas.slice(1)")
TEST_RUNNER_WINTER_CANVAS=$(node -p "require('$TOKENS').winter.canvas.slice(1)")
export TEST_RUNNER_CAMPFIRE_CANVAS TEST_RUNNER_WINTER_CANVAS
if [ "${REINSTALL:-}" = 1 ]; then
  APP=${APP:-$(ls -td "$HOME"/Library/Developer/Xcode/DerivedData/TadakTadak-*/Build/Products/Debug-iphoneos/TadakTadak.app 2> /dev/null | head -1)}
  [ -d "$APP" ] || { echo "설치할 .app 없음. APP 환경 변수로 지정" >&2; exit 1; }
  xcrun devicectl device uninstall app --device "$UDID" com.boriguri.tadaktadak > /dev/null
  xcrun devicectl device install app --device "$UDID" "$APP" > /dev/null
  ONLY=-only-testing:TadakTadakUITests/ShortcutUITests/test1ShortcutDisplay
else
  seed
fi

LOG="$OUT/xcodebuild.log"
: > "$LOG"
# UI 자동화 암호 입력이 `xcodebuild` 실행마다 요구되어 한 번의 실행으로 전체 테스트 진행
# shellcheck disable=SC2086
xcodebuild test \
  -project "$DIR/TadakTadakUITests.xcodeproj" \
  -scheme TadakTadakUITests \
  -destination "id=$UDID" \
  $ONLY \
  -allowProvisioningUpdates \
  -resultBundlePath "$OUT/result.xcresult" \
  DEVELOPMENT_TEAM="$TEAM" > "$LOG" 2>&1 &
TEST_PID=$!
handled=0
# 스크립트 종료 시 `xcodebuild`도 종료. 저장값 변경 실패 후 기기에서 테스트가 이어지는 것 방지
# 중간 종료에도 저장값을 집중/휴식 타이머 1분으로 복원
trap 'kill "$TEST_PID" 2> /dev/null || true; [ "$handled" -eq 0 ] || seed || true' EXIT

# 테스트의 `SEED` 요청마다 저장값 변경 후 앱 재실행. 테스트는 앱 재실행으로 완료 확인
while kill -0 "$TEST_PID" 2> /dev/null; do
  requested=$(grep -c '^SEED	' "$LOG" || true)
  while [ "$handled" -lt "$requested" ]; do
    handled=$((handled + 1))
    # XCTest 출력 줄 끝에 `\r`이 붙어 제거
    scenario=$(grep '^SEED	' "$LOG" | sed -n "${handled}p" | cut -f2 | tr -d '\r')
    if [ "$scenario" = default ]; then seed; else seed --scenario "$scenario"; fi
    xcrun devicectl device process launch --device "$UDID" com.boriguri.tadaktadak --quiet > /dev/null
  done
  sleep 1
done
# 테스트 실패도 결과 줄로 보고하므로 종료 코드 대신 출력으로 판정
wait "$TEST_PID" || true

# 파이프라인 종료 코드는 마지막 명령 기준이라 `grep` 결과를 파일로 받아 판정
grep '^REPORT	' "$LOG" > "$OUT/report.tsv" || { echo "결과 없음. 로그: $LOG" >&2; exit 1; }
cut -f2- "$OUT/report.tsv"
