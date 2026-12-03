#!/bin/sh
# Test Cases: TC-SETTINGS-011, TC-SETTINGS-012, TC-SETTINGS-013, TC-SETTINGS-017, TC-SETTINGS-023, TC-SETTINGS-014, TC-SETTINGS-018, TC-SETTINGS-021, TC-SETTINGS-015, TC-SETTINGS-016, TC-SETTINGS-020, TC-SETTINGS-019, TC-SETTINGS-022, TC-LOCK-SCREEN-007
# 소요 시간: 10분
# 주의사항:
# - 기기 날짜를 변경하고 끝나거나 중단되면 Mac 시각과 원래 자동 날짜와 시간 설정으로 복원
# - 앱 데이터를 삭제해 새로 설치한 상태로 초기화하고 끝나면 타이머 시간(분)을 1분으로 복원
. "$(dirname "$0")/lib.sh"

# 2027년은 윤년이 아니어서 2월 28일이 겨울 테마 기간 종료 전날
OUTSIDE=2026-11-30
START=2026-12-01
LAST=2027-02-28
AFTER=2027-03-01
NEXT_START=2027-12-01

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
# 타이머 화면 배경색(모닥불/겨울 `canvas`)과 겨울 테마 집중 타이머의 실시간 업데이트 알림 강조색(`focus/arc`). 「#」을 뺀 토큰 값
# shellcheck disable=SC2046
set -- $(node -p "const t = require('$ROOT/src/shared/constants/colorTokens.json'); [t.campfire.canvas, t.winter.canvas, t.winter['focus/arc']].map((color) => color.slice(1)).join(' ')")
CAMPFIRE_CANVAS=$1
WINTER_CANVAS=$2
WINTER_FOCUS=$3
CAMPFIRE="모닥불(기본)/campfire/$CAMPFIRE_CANVAS"
WINTER="겨울/winter/$WINTER_CANVAS"

# $1 날짜, [$2] 시각
reinstall() {
  clear_app
  set_date "$1" "${2:-}"
  launch
  close_tooltip
}

# 기기 날짜를 $1로 설정하고 앱 종료 후 다시 진입. 테마는 앱 시작 시 기기 날짜로 결정
relaunch_on() {
  set_date "$1"
  relaunch
}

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

# 타이머 화면 빈 곳 4점 중 3점 이상이 같은 색이면 그 색. 눈송이가 지나가는 점 1개를 제외하려고 다수결
# 좌표는 Galaxy S20+(1080x2400) 기준. `screencap` 원본은 머리글 16바이트(너비, 높이 포함) 뒤 화소마다 RGBA 4바이트
# 화면 원본(약 10MB)을 옮기지 않도록 기기에서 화소만 읽고, 3점 이상 일치하지 않으면 3회까지 다시 캡처
background_color() {
  offsets=$(for point in "60 700" "540 1300" "1000 1500" "100 2000"; do
    # shellcheck disable=SC2086
    set -- $point
    echo $((16 + ($2 * 1080 + $1) * 4))
  done | tr '\n' ' ')
  for _ in 1 2 3; do
    sleep 1
    pixels=$(device shell "screencap /sdcard/device-test-screen.raw && od -An -tu4 -N8 /sdcard/device-test-screen.raw && for offset in $offsets; do od -An -tx1 -j \$offset -N3 /sdcard/device-test-screen.raw; done; rm -f /sdcard/device-test-screen.raw" | tr -d '\r')
    size=$(printf '%s\n' "$pixels" | head -1 | awk '{ print $1 "x" $2 }')
    [ "$size" = 1080x2400 ] || { echo "화면 크기 $size. 배경색 좌표는 1080x2400 기준" >&2; exit 1; }
    # shellcheck disable=SC2046
    set -- $(printf '%s\n' "$pixels" | tail -n +2 | tr -d ' ' | sort | uniq -c | sort -rn | head -1)
    [ "${1:-0}" -ge 3 ] && { echo "$2"; return; }
  done
  echo 불명
}

# 타이머 시작 후 게시된 실시간 업데이트 알림의 강조색. 최대 10초 대기
posted_live_color() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    live=$(live_color)
    [ -n "$live" ] && { echo "$live"; return; }
    sleep 1
  done
}

# 정지 후 이전 타이머의 실시간 업데이트 알림이 남으면 다음 판정이 그 색을 읽어 사라질 때까지 대기
wait_live_removed() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    [ "$(count_notifications live-activity)" = 0 ] && return
    sleep 1
  done
  echo "실시간 업데이트 알림이 사라지지 않음" >&2
  exit 1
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

reinstall $OUTSIDE
open_theme_list
ko="$(label_of theme-campfire)/$(label_of theme-winter)/$(checked_theme)"
tap modal-close
select_language en-US
open_theme_list
en="$(label_of theme-campfire)/$(label_of theme-winter)"
tap modal-close
select_language system
ok=0
[ "$ko" = "모닥불(기본)/겨울/campfire" ] || ok=1
[ "$en" = "Campfire (default)/Winter" ] || ok=1
report TC-SETTINGS-011 $ok "$OUTSIDE 새로 설치, 테마 선택 화면 $ko, 영어 $en"

select_theme winter
check_theme TC-SETTINGS-012 "$WINTER" "$OUTSIDE 겨울 선택 후"

relaunch
check_theme TC-SETTINGS-013 "$WINTER" "$OUTSIDE 겨울 선택 후 앱 종료, 다시 진입 시"

# 자정 전에 앱 실행을 마치고 모닥불이 표시됐는지 사전조건도 함께 판정
reinstall $OUTSIDE 23:59
before=$(background_color)
before_date=$(device shell date +%F | tr -d '\r')
wait_until_epoch "$(device shell date -d "'$START 00:00'" +%s | tr -d '\r')"
go_home
launch
state=$(theme_state)
ok=0
[ "$before_date" = $OUTSIDE ] || ok=1
[ "$before" = "$CAMPFIRE_CANVAS" ] || ok=1
[ "$state" = "$CAMPFIRE" ] || ok=1
report TC-SETTINGS-017 $ok "$OUTSIDE 23:59 실행 후 $before_date 배경색 $before, $START 이후 백그라운드에서 다시 전환 시 테마 $state"

reinstall $OUTSIDE
select_theme campfire
relaunch_on $START
check_theme TC-SETTINGS-023 "$WINTER" "$OUTSIDE 모닥불 선택 후 $START 다시 진입 시"

reinstall $START
check_theme TC-SETTINGS-014 "$WINTER" "$START 새로 설치 후 진입 시"

select_theme campfire
relaunch
check_theme TC-SETTINGS-018 "$CAMPFIRE" "$START 자동 적용 중 모닥불 선택 후 앱 종료, 다시 진입 시"

relaunch_on $NEXT_START
check_theme TC-SETTINGS-021 "$CAMPFIRE" "$START 자동 적용 중 모닥불 선택 후 $NEXT_START 다시 진입 시"

reinstall $LAST
check_theme TC-SETTINGS-015 "$WINTER" "$LAST 새로 설치 후 진입 시"

relaunch_on $AFTER
after=$(theme_state)
ok=0
[ "$after" = "$CAMPFIRE" ] || ok=1
report TC-SETTINGS-016 $ok "$LAST 자동 적용 후 $AFTER 다시 진입 시 테마 $after"
relaunch_on $NEXT_START
state=$(theme_state)
ok=0
[ "$after" = "$CAMPFIRE" ] || ok=1
[ "$state" = "$WINTER" ] || ok=1
report TC-SETTINGS-020 $ok "$LAST 자동 적용 후 $AFTER 테마 $after, $NEXT_START 다시 진입 시 테마 $state"

reinstall $LAST
select_theme winter
relaunch_on $AFTER
check_theme TC-SETTINGS-019 "$WINTER" "$LAST 자동 적용 중 겨울 선택 후 $AFTER 다시 진입 시"

close_app
run_shortcut
color=$(background_color)
live=$(posted_live_color)
running=진행
is_idle && running=대기
ok=0
[ "$running" = 진행 ] || ok=1
[ "$color" = "$WINTER_CANVAS" ] || ok=1
[ "$live" = "$WINTER_FOCUS" ] || ok=1
report TC-SETTINGS-022 $ok "겨울 테마 앱 종료 상태에서 단축어 실행 후 타이머 $running, 타이머 화면 배경색 $color, 실시간 업데이트 알림 강조색 $live"
tap controls-stop
wait_live_removed

tap controls-play
live=$(posted_live_color)
ok=0
[ "$live" = "$WINTER_FOCUS" ] || ok=1
report TC-LOCK-SCREEN-007 $ok "겨울 테마 집중 타이머 시작 후 실시간 업데이트 알림 강조색 $live"
tap controls-stop

# 테마 선택 이력을 남기지 않도록 새로 설치한 상태로 끝냄
clear_app
