#!/bin/sh
# Test Cases: TC-SETTINGS-012, TC-SETTINGS-013, TC-LOCK-SCREEN-007
# 소요 시간: 10분
# 주의사항:
# - 앱 데이터를 삭제해 새로 설치한 상태로 초기화하고 끝나면 타이머 시간(분)을 1분으로 복원
. "$(dirname "$0")/lib.sh"

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
# 타이머 화면 배경색(겨울 `canvas`)과 겨울 테마 집중 타이머의 실시간 업데이트 알림 강조색(`focus/arc`). 「#」을 뺀 토큰 값
# shellcheck disable=SC2046
set -- $(node -p "const t = require('$ROOT/src/shared/config/colorTokens.json'); [t.winter.canvas, t.winter['focus/arc']].map((color) => color.slice(1)).join(' ')")
WINTER_CANVAS=$1
WINTER_FOCUS=$2
WINTER="겨울/winter/$WINTER_CANVAS"

open_theme_list() {
  tap settings
  tap settings-theme
  wait_for theme-winter
}

# 테마 선택 화면에서 체크 아이콘이 있는 행의 테마 ID. 체크 아이콘은 행 안 첫 요소 `ViewGroup`
checked_theme() {
  grep -o '<node [^>]*>' "$OUT/ui.xml" | awk '
    found && index($0, "android.view.ViewGroup") { print id }
    { found = 0 }
    match($0, /resource-id="theme-[a-z]+"/) { id = substr($0, RSTART + 19, RLENGTH - 20); found = 1 }'
}

# $1 testID의 `content-desc`
label_of() {
  grep -o "resource-id=\"$1\"[^>]*content-desc=\"[^\"]*\"" "$OUT/ui.xml" | sed -E 's/.*content-desc="([^"]*)"$/\1/'
}

# 타이머 시작 후 게시된 실시간 업데이트 알림의 강조색. 최대 10초 대기
posted_live_color() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    live=$(live_color)
    [ -n "$live" ] && { echo "$live"; return; }
    sleep 1
  done
}

# 설정 화면 테마 행 값, 테마 선택 화면의 체크된 테마 ID, 타이머 화면 배경색. 예: `겨울/winter/` 뒤에 겨울 `canvas` 토큰 값
theme_state() {
  color=$(background_color)
  tap settings
  wait_for settings-theme
  value=$(label_of settings-theme)
  tap settings-theme
  wait_for theme-winter
  echo "$value/$(checked_theme)/$color"
  tap modal-close
}

# $1 테마 ID
select_theme() {
  open_theme_list
  tap "theme-$1"
  tap modal-close
}

# $1 TC ID, $2 기대 상태(`theme_state` 형식), $3 근거 앞부분
check_theme() {
  state=$(theme_state)
  ok=0
  [ "$state" = "$2" ] || ok=1
  report "$1" $ok "$3 테마 $state"
}

set_ringer 2

clear_app
launch
close_tooltip

# 모닥불 선택으로 사전조건 「모닥불 테마 표시 중」을 날짜와 무관하게 만든 뒤 겨울 선택
select_theme campfire
select_theme winter
check_theme TC-SETTINGS-012 "$WINTER" "모닥불 선택 후 겨울 선택 시"

relaunch
check_theme TC-SETTINGS-013 "$WINTER" "겨울 선택 후 앱 종료, 다시 진입 시"

tap controls-play
live=$(posted_live_color)
ok=0
[ "$live" = "$WINTER_FOCUS" ] || ok=1
report TC-LOCK-SCREEN-007 $ok "겨울 테마 집중 타이머 시작 후 실시간 업데이트 알림 강조색 $live"
tap controls-stop

# 테마 선택 이력을 남기지 않도록 새로 설치한 상태로 끝냄
clear_app
