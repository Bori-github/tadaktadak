#!/bin/sh
# Test Cases: TC-SETTINGS-024
# 소요 시간: 2분
# 주의사항:
# - 앱 데이터를 삭제해 새로 설치한 상태로 초기화하고 끝나면 타이머 시간(분)을 1분으로 복원
# - 앱 아이콘은 복원하지 않음. 복원 단계에서 앱이 다시 실행되며 표시 테마의 앱 아이콘이 켜짐
. "$(dirname "$0")/lib.sh"

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
# 타이머 화면 배경색(겨울 `canvas`). 「#」을 뺀 토큰 값
WINTER_CANVAS=$(node -p "require('$ROOT/src/shared/config/colorTokens.json').winter.canvas.slice(1)")

# 앱 서랍에 표시되는 앱 아이콘의 activity-alias 이름. 이름순으로 공백 구분. 예: `MainActivityDefault MainActivityWinter`
app_icons() {
  device shell cmd package query-activities -a android.intent.action.MAIN -c android.intent.category.LAUNCHER --components | grep -o "$PACKAGE/\.[A-Za-z]*" | sed 's|.*/\.||' | sort | tr '\n' ' ' | sed 's/ $//'
}

# $1 테마 ID
select_theme() {
  tap settings
  tap settings-theme
  tap "theme-$1"
  tap modal-close
}

# $1 activity-alias 이름. 앱 종료 후 그 앱 아이콘으로 다시 진입
launch_icon() {
  close_app
  device shell am start -n "$PACKAGE/.$1" > /dev/null
  wait_for controls-play
  wait_until_gone splash
}

clear_app
launch
close_tooltip
# 사전조건 「모닥불 앱 아이콘」: 모닥불 선택 후 모닥불 앱 아이콘으로 다시 진입해 다른 앱 아이콘 정리
select_theme campfire
launch_icon MainActivityDefault
before=$(app_icons)

select_theme winter
sleep 2
app=$(resumed_activity | grep -q "$PACKAGE" && echo 유지 || echo 종료)
selected=$(app_icons)

launch_icon MainActivityWinter
after=$(app_icons)
color=$(background_color)
ok=0
[ "$before" = MainActivityDefault ] || ok=1
[ "$app" = 유지 ] || ok=1
[ "$selected" = "MainActivityDefault MainActivityWinter" ] || ok=1
[ "$after" = MainActivityWinter ] || ok=1
[ "$color" = "$WINTER_CANVAS" ] || ok=1
report TC-SETTINGS-024 $ok "변경 전 앱 아이콘 $before, 겨울 선택 후 앱 $app, 앱 아이콘 $selected, 겨울 앱 아이콘으로 다시 진입 후 앱 아이콘 $after, 배경색 $color"

clear_app
