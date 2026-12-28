#!/bin/sh
# 실기기 테스트 공통 함수. 케이스 스크립트에서 `.`으로 불러 씀
# 전제: Google Play 내부 테스트 트랙 설치본, 집중/휴식 타이머 1분, 진동 토글 켜짐, 배경음 꺼짐, 알림 권한 허용, 시스템 언어 한국어, 보안 잠금(PIN/패턴) 없음
# 결과 확인 기준은 `TESTS.md` 「결과 확인」
set -eu

PACKAGE=com.boriguri.tadaktadak
SERIAL=${SERIAL:-$(adb devices | awk 'NR > 1 && $2 == "device" { print $1; exit }')}
OUT=${OUT:-$(mktemp -d)}
# `IAudioService$Stub` 트랜잭션 번호. Galaxy S20+ Android 13 기준. 기기/OS 변경 시 `TESTS.md` 「기능 번호 확인」으로 다시 확인
SET_RINGER=34
GET_RINGER=36
# 시계판 중심에서 손잡이까지 거리(px). Galaxy S20+ 측정 시 300~420에서 손잡이가 잡혀 가운데 값 사용
DIAL_RADIUS=${DIAL_RADIUS:-360}
# 타이머 시작 시각부터 결과를 확인할 때까지 기다리는 초. 집중/휴식 타이머 1분 전제에 완료 처리 여유 3초
FOCUS_DONE=63
REST_DONE=123

[ -n "$SERIAL" ] || { echo "연결된 기기 없음" >&2; exit 1; }

device() {
  adb -s "$SERIAL" "$@"
}

# 전제 조건이 릴리즈 빌드이므로 개발 빌드에서 경고 출력
# 개발 빌드는 개발 패널의 남은 시간이 1초마다 변경되어 타이머 진행 중 `uiautomator dump` 실패
if device shell dumpsys package "$PACKAGE" | grep -q 'pkgFlags=.*DEBUGGABLE'; then
  echo "경고: 개발 빌드. 타이머 진행 중 화면 덤프가 실패할 수 있어 릴리즈 빌드로 실행 필요" >&2
fi

# 0 무음, 1 진동, 2 소리
ringer() {
  device shell service call audio "$GET_RINGER" | sed -E 's/.*00000000 0000000([0-2]).*/\1/'
}

set_ringer() {
  device shell service call audio "$SET_RINGER" i32 "$1" s16 com.android.shell > /dev/null
  [ "$(ringer)" = "$1" ] || { echo "벨소리 모드를 $1(으)로 설정하지 못함" >&2; exit 1; }
}

# 덤프 실패 시 이전 화면 파일을 읽지 않도록 먼저 삭제
# 덤프 파일을 저장하고도 종료 코드 137을 반환하는 경우가 있어 종료 코드 대신 파일 끝 `</hierarchy>`로 판정
# 빈 화면 파일을 요소 없음으로 판정하지 않도록 3회 실패하면 중단. 토스트 표시 3.5초 안에 끝나도록 대기 없이 다시 시도
dump_ui() {
  for _ in 1 2 3; do
    device shell 'rm -f /sdcard/device-test-ui.xml; uiautomator dump /sdcard/device-test-ui.xml > /dev/null 2>&1; cat /sdcard/device-test-ui.xml' > "$OUT/ui.xml" 2> /dev/null || true
    grep -q '</hierarchy>' "$OUT/ui.xml" && return
  done
  echo "화면 덤프 3회 실패" >&2
  exit 1
}

# 화면 덤프에서 $1 속성을 가진 첫 요소의 bounds 중심점
center_of() {
  grep -o "$1[^>]*bounds=\"[^\"]*\"" "$OUT/ui.xml" | head -1 | sed -E 's/.*\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]"$/\1 \2 \3 \4/' | awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }'
}

# `testID`가 `resource-id`로 노출됨
center() {
  center_of "resource-id=\"$1\""
}

# 마지막 화면 덤프 기준
visible() {
  [ -n "$(center "$1")" ] && echo 표시 || echo 없음
}

# 정지 버튼 비활성이면 대기 상태. Android 접근성 트리에는 `remaining-seconds`가 없음
# 덤프 실패를 진행 상태로 판정하지 않도록 정지 버튼이 있는 덤프에서 판정
is_idle() {
  wait_for controls-stop
  grep -q 'resource-id="controls-stop"[^>]*enabled="false"' "$OUT/ui.xml"
}

wait_for() {
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    dump_ui
    [ -n "$(center "$1")" ] && return
    sleep 1
  done
  echo "화면에서 $1 을 찾지 못함" >&2
  exit 1
}

# 스플래시가 표시되는 동안 터치 입력이 차단되어 사라질 때까지 대기
wait_until_gone() {
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    dump_ui
    [ -z "$(center "$1")" ] && return
    sleep 1
  done
  echo "$1 이 사라지지 않음" >&2
  exit 1
}

open_app() {
  device shell input keyevent KEYCODE_WAKEUP
  device shell wm dismiss-keyguard
  device shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
}

launch() {
  open_app
  wait_for controls-play
  wait_until_gone splash
}

grant() {
  device shell pm grant "$PACKAGE" android.permission.POST_NOTIFICATIONS
}

# `pm clear`가 알림 권한도 회수해 삭제 직후 다시 허용
clear_app() {
  device shell pm clear "$PACKAGE" > /dev/null
  grant
  cleared_app=1
}

tooltip_shown() {
  dump_ui
  [ -n "$(center ambient-sound-tooltip)" ]
}

close_tooltip() {
  tooltip_shown || return 0
  device shell input keyevent KEYCODE_BACK
  sleep 1
}

# 기기 시각을 $1(YYYY-MM-DD) $2(HH:MM, 기본 12:00)로 설정. 자동 날짜와 시간을 끄고 설정하며 `restore`가 Mac 시각과 원래 설정으로 되돌림
set_date() {
  changed_date=1
  device shell "[ -f $AUTO_TIME_FILE ] || echo $original_auto_time > $AUTO_TIME_FILE"
  device shell settings put global auto_time 0
  device shell cmd alarm set-time "$(($(device shell date -d "'$1 ${2:-12:00}'" +%s | tr -d '\r') * 1000))"
  [ "$(device shell date +%F | tr -d '\r')" = "$1" ] || { echo "기기 날짜를 $1(으)로 설정하지 못함" >&2; exit 1; }
}

# 1 켜짐, 0 꺼짐
set_airplane() {
  device shell cmd connectivity airplane-mode "$([ "$1" = 1 ] && echo enable || echo disable)"
}

online() {
  ! device shell dumpsys connectivity | grep -q 'Active default network: none'
}

# 비행기 모드 해제 후 기본 네트워크 재연결까지 5초가 걸려 최대 15초 대기
wait_online() {
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    online && return
    sleep 1
  done
  return 1
}

# 최근 앱 화면에서 앱 카드를 위로 드래그해 앱 종료. `am force-stop`과 달리 예약 알람과 알림 유지
# 카드 중심 좌표를 `card`에 남겨 `swipe_card`가 화면 덤프 없이 다시 씀
close_app() {
  device shell input keyevent KEYCODE_APP_SWITCH
  sleep 2
  dump_ui
  card=$(center_of 'content-desc="타닥타닥"')
  [ -n "$card" ] || { echo "최근 앱 화면에서 앱 카드를 찾지 못함" >&2; exit 1; }
  swipe_card
}

# 최근 앱 화면의 `card` 좌표를 위로 드래그하고 최근 앱 목록에서 앱 작업이 사라졌는지 확인
# 진행 상태에서는 예약 알람이 앱 프로세스를 다시 띄워 프로세스 유무로 판정하지 않음
swipe_card() {
  # shellcheck disable=SC2086
  set -- $card
  device shell input swipe "$1" "$2" "$1" 50 500
  sleep 2
  go_home
  if device shell dumpsys activity recents | grep -q "A=[0-9]*:$PACKAGE "; then
    echo "최근 앱 목록에 앱이 남아 있음" >&2
    exit 1
  fi
}

relaunch() {
  close_app
  launch
}

# 손잡이를 $1분 위치에서 $2분 위치로 드래그. 시계판 중심은 `readout-focus` 터치 영역의 중심과 같음
drag_minutes() {
  wait_for readout-focus
  # shellcheck disable=SC2046
  set -- "$1" "$2" $(center readout-focus)
  # shellcheck disable=SC2046
  device shell input swipe $(dial_point "$3" "$4" "$1") $(dial_point "$3" "$4" "$2") 800
  sleep 1
  changed_minutes=$([ "$2" = 1 ] || echo 1)
}

# 중심 x, y에서 $3분 방향으로 `DIAL_RADIUS`만큼 떨어진 좌표. 12시가 0분
dial_point() {
  awk -v cx="$1" -v cy="$2" -v r="$DIAL_RADIUS" -v m="$3" 'BEGIN { a = (m * 6 - 90) * 3.14159265 / 180; printf "%d %d", cx + r * cos(a), cy + r * sin(a) }'
}

# 집중 타이머 시간(분). Skia로 그려 화면에서 읽지 못해 타이머를 잠시 시작해 실시간 업데이트 알림 제목으로 확인
focus_minutes() {
  tap controls-play
  sleep 2
  minutes=$(live_minutes)
  tap controls-stop
  sleep 1
  [ -n "$minutes" ] || { echo "실시간 업데이트 알림에서 타이머 시간을 읽지 못함" >&2; exit 1; }
  echo "$minutes"
}

# 실시간 업데이트 알림 제목의 분. 알림이 없으면 빈 값
live_minutes() {
  notification_extra live-activity android.title | grep -Eo '^[0-9]+' || true
}

tap() {
  wait_for "$1"
  # shellcheck disable=SC2046
  device shell input tap $(center "$1")
}

now_epoch() {
  device shell date +%s | tr -d '\r'
}

# `dumpsys vibrator_manager`의 `startTime` 형식(MM-DD HH:MM:SS)
now_stamp() {
  device shell "date '+%m-%d %H:%M:%S'" | tr -d '\r'
}

# adb 연결이 끊겨 시각을 읽지 못하면 무한 반복하지 않고 종료
wait_until_epoch() {
  while now=$(now_epoch) && [ -n "$now" ]; do
    [ "$now" -ge "$1" ] && return
    sleep 1
  done
  echo "기기 시각을 읽지 못함" >&2
  exit 1
}

# `dumpsys` 결과에 서비스 머리글이 없으면 adb 실패로 보고 종료. 빈 결과가 「0개」로 판정되지 않도록 여기서 막음
dumpsys_checked() {
  header=$1
  shift
  out=$(device shell dumpsys "$@")
  case "$out" in
    *"$header"*) printf '%s\n' "$out" ;;
    *) echo "dumpsys $1 결과를 읽지 못함" >&2; exit 1 ;;
  esac
}

notification_dump() {
  dumpsys_checked "Current Notification Manager state" notification --noredact
}

# 앱 알림의 채널 이름. 한 줄에 하나
# 알림을 다시 게시하는 순간 같은 알림이 두 목록에 함께 나와 `key`로 중복 제거
notifications() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" '
    /NotificationRecord\(/ && index($0, "pkg=" pkg " ") {
      match($0, /key=[^ ]*/); key = substr($0, RSTART, RLENGTH)
      if (seen[key]++) next
      match($0, /channel=[a-z_-]*/); print substr($0, RSTART + 8, RLENGTH - 8)
    }'
}

count_notifications() {
  list=$(notifications)
  printf '%s\n' "$list" | grep -cx "$1" || true
}

# `since` 이후 이 앱의 진동. 한 줄에 경로(`app` 앱 직접, `notification` 알림)와 `Usage`
# 알림 진동은 다른 앱 것도 `opPkg: android`라 `reason`의 패키지 이름으로 구분
vibrations_since() {
  dump=$(dumpsys_checked "Vibrator Manager Service" vibrator_manager)
  printf '%s\n' "$dump" | grep "startTime: " | awk -v since="$1" -v pkg="$PACKAGE" '
    { split($0, a, "startTime: "); t = substr(a[2], 1, 14) }
    # 취소/무시된 진동은 재생되지 않아 제외. 확인 시점에 재생 중(`running`)인 진동은 포함
    t >= since && !index($0, "status: cancelled") && !index($0, "status: ignored") {
      match($0, /Usage=[A-Z_]+/); usage = substr($0, RSTART + 6, RLENGTH - 6)
      if (index($0, "opPkg: " pkg ",")) print "app", usage
      else if (index($0, "opPkg: android,") && index($0, "(" pkg " ")) print "notification", usage
    }'
}

# 실시간 업데이트 알림의 끝날 시각(밀리초). 남은 시간은 Skia로 그려 접근성 트리에 없어 이 값으로 확인
live_ends_at() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" '
    /NotificationRecord\(/ { on = index($0, "pkg=" pkg " ") && index($0, "channel=live-activity ") }
    on && /when=[0-9]+/ { sub(/.*when=/, ""); print; exit }'
}

# 실시간 업데이트 알림의 작은 아이콘 리소스 ID. 집중/휴식 타이머마다 다름
live_icon() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" '
    /NotificationRecord\(/ { on = index($0, "pkg=" pkg " ") && index($0, "channel=live-activity ") }
    on && /icon=Icon\(/ { match($0, /id=0x[0-9a-f]+/); print substr($0, RSTART + 3, RLENGTH - 3); exit }'
}

# 실시간 업데이트 알림의 강조색(`setColor`). 「#」을 뺀 RGB. 잠금화면과 알림창이 같은 알림을 표시
live_color() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" '
    /NotificationRecord\(/ { on = index($0, "pkg=" pkg " ") && index($0, "channel=live-activity ") }
    on && /color=0xff[0-9a-f]+/ { match($0, /color=0xff[0-9a-f]+/); print substr($0, RSTART + 10, RLENGTH - 10); exit }'
}

# 타이머 화면의 배경색. 「#」을 뺀 RGB 값
# 빈 곳 4군데의 색 중 3군데 이상 같은 색을 사용. 겨울 테마의 눈송이가 한 군데를 가려도 배경색을 얻기 위함
# 좌표는 Galaxy S20+ 화면(1080x2400) 기준
# 캡처 파일(약 10MB)을 Mac으로 옮기지 않고 기기에서 4군데의 색만 읽음. 파일은 앞 16바이트(너비, 높이 등) 뒤로 화소마다 4바이트(RGBA)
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

# `since` 이후 이 앱의 소리 재생 수. 앱 직접 재생은 오디오 로그의 앱 uid, 알림음은 `mSoundNotificationKey`로 확인
sounds_since() {
  uid=$(device shell dumpsys package "$PACKAGE" | grep -m1 -o 'userId=[0-9]*' | sed 's/userId=//')
  [ -n "$uid" ] || { echo "앱 uid를 읽지 못함" >&2; exit 1; }
  dump=$(dumpsys_checked "playback activity as reported through PlayerBase" audio)
  played=$(printf '%s\n' "$dump" 2> /dev/null | awk -v since="$1" -v uid="uid/pid:$uid/" '
    /playback activity as reported through PlayerBase/ { on = 1; next }
    on && /^$/ { on = 0 }
    on && substr($0, 1, 14) >= since && index($0, "new player") && index($0, uid) { n++ }
    END { print n + 0 }')
  dump=$(notification_dump)
  notification=$(printf '%s\n' "$dump" | grep -c "mSoundNotificationKey=.*$PACKAGE" || true)
  echo $((played + notification))
}

# 완료 알림 개수. 진동 토글에 따라 `vibration` 또는 `banner` 채널
count_completions() {
  echo $(($(count_notifications vibration) + $(count_notifications banner)))
}

# 진행 상태이면 진행 막대 갱신 알람과 완료 알림 알람이 예약됨
count_alarms() {
  dump=$(dumpsys_checked "Current Alarm Manager state" alarm)
  printf '%s\n' "$dump" | grep -c "Alarm{.* $PACKAGE}" || true
}

# 앱 창 `fl`의 `0x80`(`FLAG_KEEP_SCREEN_ON`) 비트
keep_screen_on() {
  fl=$(device shell dumpsys window windows | grep -A30 "$PACKAGE/" | grep -o ' fl=[0-9a-f]*' | head -1 | sed 's/ fl=//')
  [ -n "$fl" ] || { echo "앱 창 fl 값을 찾지 못함" >&2; exit 1; }
  [ $((0x$fl & 0x80)) -ne 0 ]
}

# 채널 알림 하나의 extras 값. 예: `notification_extra live-activity android.progress`
notification_extra() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" -v channel="channel=$1 " -v key="$2=" '
    /NotificationRecord\(/ { on = index($0, "pkg=" pkg " ") && index($0, channel) }
    on && index($0, key) { sub(/.*=[A-Za-z]+ \(/, ""); sub(/\)$/, ""); print; exit }'
}

# 실시간 업데이트 알림의 버튼 문구
live_action() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="$PACKAGE" '
    /NotificationRecord\(/ { on = index($0, "pkg=" pkg " ") && index($0, "channel=live-activity ") }
    on && /\[0\] "/ { sub(/.*\[0\] "/, ""); sub(/".*/, ""); print; exit }'
}

# 앱 채널 이름. 다른 앱의 같은 ID 채널을 읽지 않도록 이 앱의 `AppSettings` 블록 안에서만 조회
channel_name() {
  dump=$(notification_dump)
  printf '%s\n' "$dump" 2> /dev/null | awk -v pkg="AppSettings: $PACKAGE " -v id="mId='$1', mName=" '
    /AppSettings: / { on = index($0, pkg) > 0; next }
    on && index($0, id) { sub(/.*mName=/, ""); sub(/, mDescription=.*/, ""); print; exit }'
}

resumed_activity() {
  device shell dumpsys activity activities | grep -m1 topResumedActivity
}

# 대기 상태에서 숫자 터치 시 조작 진동이 기록되면 진동 토글 켜짐
vibration_enabled() {
  since=$(now_stamp)
  sleep 1
  tap readout-focus
  sleep 1
  vibrations_since "$since" | grep -q '^app TOUCH'
}

# 1 켜짐, 0 꺼짐
set_vibration() {
  current=$(vibration_enabled && echo 1 || echo 0)
  [ "$current" = "$1" ] && return
  tap settings
  tap settings-vibration
  tap modal-close
  current=$(vibration_enabled && echo 1 || echo 0)
  [ "$current" = "$1" ] || { echo "진동 토글을 $1(으)로 설정하지 못함" >&2; exit 1; }
  changed_vibration=$([ "$1" = 1 ] || echo 1)
}

# $1 언어 코드 또는 `system`
select_language() {
  tap settings
  tap settings-language
  tap "language-$1"
  tap modal-close
  changed_language=$([ "$1" = system ] || echo 1)
}

# 기기 시스템 언어를 $1 언어 태그(en-US, ko-KR)로 설정. adb 설정값 변경은 적용되지 않아 설정 앱 언어 화면에서 언어 항목과 적용 버튼을 터치
set_device_language() {
  [ "$(device shell getprop persist.sys.locale | tr -d '\r')" = "$1" ] && return
  case "$1" in
    en-US) label='English (United States)' ;;
    ko-KR) label='한국어(대한민국)' ;;
    *) echo "지원하지 않는 언어 태그: $1" >&2; exit 1 ;;
  esac
  device shell am start -a android.settings.LOCALE_SETTINGS > /dev/null
  sleep 2
  dump_ui
  item=$(center_of "text=\"$label\"")
  [ -n "$item" ] || { echo "언어 항목 없음: $label" >&2; exit 1; }
  # shellcheck disable=SC2086
  device shell input tap $item
  sleep 1
  dump_ui
  # 적용 버튼 문구는 현재 시스템 언어를 따름
  apply=$(center_of 'text="적용"')
  [ -n "$apply" ] || apply=$(center_of 'text="Apply"')
  [ -n "$apply" ] || { echo "언어 적용 버튼 없음" >&2; exit 1; }
  # shellcheck disable=SC2086
  device shell input tap $apply
  sleep 3
  [ "$(device shell getprop persist.sys.locale | tr -d '\r')" = "$1" ] || { echo "기기 언어를 $1(으)로 설정하지 못함" >&2; exit 1; }
  changed_device_language=$([ "$1" = "$original_device_language" ] || echo 1)
  device shell input keyevent KEYCODE_HOME
}

# 앱을 실행하고 타이머가 진행/일시정지 상태이면 정지
start_idle() {
  launch
  is_idle || { tap controls-stop; sleep 1; }
}

# 실행 직후 홈 화면으로 보내 백그라운드에서 완료되게 함
go_home() {
  device shell input keyevent KEYCODE_HOME
}

# 앱 서랍에서 앱 아이콘을 길게 터치해 앱 아이콘 메뉴 표시. $1 앱 이름(시스템 언어 기준)
# 측정 기기 홈 화면에 앱 아이콘이 없어 앱 서랍에서 조회
# 드래그 좌표는 Galaxy S20+ One UI 런처 기준
open_shortcut_menu() {
  go_home
  sleep 1
  device shell input swipe 540 1700 540 600 300
  sleep 2
  dump_ui
  # 알림 배지 표시 시 `content-desc`에 알림 개수가 추가되어 `text`로 조회
  icon=$(center_of "text=\"$1\"")
  [ -n "$icon" ] || { echo "앱 서랍에서 앱 아이콘을 찾지 못함" >&2; exit 1; }
  # shellcheck disable=SC2086
  set -- $icon
  device shell input swipe "$1" "$2" "$1" "$2" 1000
  sleep 2
  dump_ui
}

# 앱 아이콘 메뉴의 단축어 문구. 메뉴가 없으면 빈 값
shortcut_label() {
  grep -o '<node[^>]*bubble_text[^>]*>' "$OUT/ui.xml" | head -1 | sed -E 's/.*text="([^"]*)".*resource-id.*/\1/'
}

# 표시된 앱 아이콘 메뉴에서 「타닥타닥 시작」 터치
tap_shortcut() {
  target=$(center_of 'text="타닥타닥 시작"')
  [ -n "$target" ] || { echo "앱 아이콘 메뉴에서 단축어를 찾지 못함" >&2; exit 1; }
  # shellcheck disable=SC2086
  device shell input tap $target
}

run_shortcut() {
  open_shortcut_menu 타닥타닥
  tap_shortcut
  wait_for controls-play
  wait_until_gone splash
}

# 토스트는 3.5초만 표시되어 최대 3회 덤프
toast_shown() {
  for _ in 1 2 3; do
    dump_ui
    [ -n "$(center start-rejected-toast)" ] && return
  done
  return 1
}

# 앱 아이콘 메뉴로 단축어를 실행하고 토스트 표시 여부 출력
shortcut_toast() {
  open_shortcut_menu 타닥타닥
  tap_shortcut
  toast_shown && echo 표시 || echo 없음
}

# 배경음 플레이어의 `piid`와 상태(예: `1871 started`). 재생을 시작할 때마다 플레이어를 새로 만들어 `piid`가 가장 큰 것을 읽음. 플레이어가 없으면 빈 값
ambient_state() {
  uid=$(device shell dumpsys package "$PACKAGE" | grep -m1 -o 'userId=[0-9]*' | sed 's/userId=//')
  [ -n "$uid" ] || { echo "앱 uid를 읽지 못함" >&2; exit 1; }
  dump=$(dumpsys_checked "Ringer mode" audio)
  printf '%s\n' "$dump" | awk -v uid="u/pid:$uid/" '
    index($0, "AudioPlaybackConfiguration") && index($0, uid) && index($0, "usage=USAGE_MEDIA") {
      match($0, /piid:[0-9]+/); piid = substr($0, RSTART + 5, RLENGTH - 5) + 0
      match($0, /state:[a-z]+/); if (piid >= max) { max = piid; state = substr($0, RSTART + 6, RLENGTH - 6) }
    }
    END { if (max) print max, state }'
}

# $1 기대 재생 여부(1 재생, 0 정지). 스플래시 종료 후 재생 시작까지 걸리는 시간을 감안해 최대 10초 대기
wait_ambient() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    case "$(ambient_state)" in
      *started) playing=1 ;;
      *) playing=0 ;;
    esac
    [ "$playing" = "$1" ] && return
    sleep 1
  done
  return 1
}

# 1 켜짐, 0 꺼짐. 앱이 포그라운드일 때만 재생되므로 앱 실행 후 호출
set_ambient() {
  current=$(wait_ambient 1 && echo 1 || echo 0)
  [ "$current" = "$1" ] && return
  tap ambient-sound
  wait_ambient "$1" || { echo "배경음을 $1(으)로 설정하지 못함" >&2; exit 1; }
}

# 터미널이 없으면 질문을 출력하고 `$OUT/answer` 파일이 생길 때까지 대기. 에이전트가 대화창에서 받은 답을 이 파일에 씀
wait_answer() {
  if { : < /dev/tty; } 2> /dev/null; then
    printf '%s ' "$1" > /dev/tty
    read -r answer < /dev/tty
    return
  fi
  rm -f "$OUT/answer"
  echo "수동 확인: $1. 답변 파일 $OUT/answer"
  until [ -f "$OUT/answer" ]; do sleep 1; done
  answer=$(cat "$OUT/answer")
  rm -f "$OUT/answer"
}

# 수동 확인 단계. 입력을 받을 때까지 대기
prompt() {
  wait_answer "$1 (Enter)"
}

# 수동 확인 항목. y면 성공
ask() {
  wait_answer "$1 (y/n)"
  [ "$answer" = y ]
}

# `TC ID`, 결과(통과/불일치), 근거를 탭 문자(`\t`)로 구분해 한 줄 출력. Test Run 행으로 옮기는 단위
report() {
  printf '%s\t%s\t%s\n' "$1" "$([ "$2" = 0 ] && echo 통과 || echo 불일치)" "$3"
}

original_ringer=$(ringer)
original_device_language=$(device shell getprop persist.sys.locale | tr -d '\r')
original_stay_on=$(device shell settings get global stay_on_while_plugged_in | tr -d '\r')
original_airplane=$(device shell settings get global airplane_mode_on | tr -d '\r')
# `set_date`가 기록한 원래 자동 날짜와 시간 설정. 앞선 실행이 복원 전에 끊겨 파일이 남았으면 그 값 사용
AUTO_TIME_FILE=/sdcard/device-test-auto-time
original_auto_time=$(device shell "cat $AUTO_TIME_FILE 2> /dev/null || settings get global auto_time" | tr -d '\r')
# 스크립트가 바꾼 설정을 전제 조건(타이머 1분, 진동 토글 켜짐, 시스템 언어, 배경음 꺼짐)으로 되돌림
# 단계마다 서브셸에서 실행해 앞 단계가 실패해도(`exit`) 다음 단계를 계속 진행
restore() {
  set +e
  [ -z "${changed_date:-}" ] || { device shell cmd alarm set-time "$(($(date +%s) * 1000))"; device shell settings put global auto_time "$original_auto_time" && device shell rm -f "$AUTO_TIME_FILE"; }
  [ -z "${changed_airplane:-}" ] || set_airplane "$original_airplane"
  # 앱 데이터 삭제로 타이머 시간(분)이 기본값 집중 25분/휴식 5분이 되어 여기서 1분으로 되돌림
  [ -z "${cleared_app:-}" ] || (start_idle && close_tooltip && drag_minutes 25 1 && tap readout-rest && drag_minutes 5 1 && tap readout-focus)
  [ -z "${changed_minutes:-}" ] || (start_idle && minutes=$(focus_minutes) && drag_minutes "$minutes" 1)
  [ -z "${changed_vibration:-}" ] || (start_idle && set_vibration 1)
  [ -z "${changed_language:-}" ] || (start_idle && select_language system)
  [ -z "${changed_device_language:-}" ] || (set_device_language "$original_device_language")
  [ -z "${changed_ambient:-}" ] || (start_idle && set_ambient 0)
  (set_ringer "$original_ringer")
  device shell settings put global stay_on_while_plugged_in "$original_stay_on"
}
# 비정상 종료 시에도 바꾼 설정 복원
trap restore EXIT
# 화면 꺼짐 시 터치가 실패하므로 화면 켜짐 유지. 무선 연결은 충전 중이 아닐 수 있어 전원과 무관하게 적용
device shell svc power stayon true
