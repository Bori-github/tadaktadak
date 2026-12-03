import XCTest

final class ShortcutUITests: DeviceUITestCase {
    func test1ShortcutDisplay() {
        XCUIDevice.shared.press(.home)
        sleep(1)
        let inShortcuts = shortcutTile().exists
        XCUIDevice.shared.press(.home)
        sleep(1)
        // 홈 화면을 빠르게 쓸어내려 Spotlight 표시. 누른 뒤 천천히 끌면 위젯/아이콘 조작으로 처리됨
        // 검색 화면은 `com.apple.Spotlight` 프로세스
        // 앱 보관함 페이지에서 쓸어내리면 앱 보관함 검색이 열려, 홈 화면에서 한 번 더 눌러 첫 페이지로 이동
        XCUIDevice.shared.press(.home)
        sleep(1)
        springboard.swipeDown()
        _ = spotlight.textFields["SpotlightSearchField"].waitForExistence(timeout: 5)
        // 앱 이름만 검색하면 단축어가 「더 보기」 안에 있어 단축어 이름 전체로 검색
        spotlight.typeText(SHORTCUT_LABEL)
        // 웹 검색 제안 셀도 라벨이 단축어 이름과 같아 단축어 결과 셀 식별자로 구분
        let shortcutCell = NSPredicate(format: "identifier BEGINSWITH 'Identifier:AppViewResultCell' AND label CONTAINS %@", SHORTCUT_LABEL)
        let inSpotlight = spotlight.cells.matching(shortcutCell).firstMatch.waitForExistence(timeout: 5)
        XCUIDevice.shared.press(.home)
        // 기기 언어 대신 단축어 앱의 실행 인자로 영어 지정
        shortcuts.terminate()
        shortcuts.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        shortcuts.launch()
        let inEnglish = shortcutTile(SHORTCUT_LABEL_EN, app: APP_NAME_EN).exists
        // 다음 테스트가 한국어로 열도록 종료 후 실행 인자 제거
        shortcuts.terminate()
        shortcuts.launchArguments = []
        report("TC-TIMER-018", inShortcuts && inSpotlight && inEnglish, "단축어 앱 한국어 \(inShortcuts ? "표시" : "없음"), Spotlight \(inSpotlight ? "표시" : "없음"), 단축어 앱 영어 \(inEnglish ? "표시" : "없음")")
    }

    func test2StartFromBackground() {
        launchIdle()
        // 권한이 승인되지 않으면 알림 설정 버튼 표시. 백그라운드 완료 알림이 오지 않아 판정 불가
        if element("notification-settings").exists {
            report("TC-TIMER-020", result: UNMET, "알림 권한 없음")
            return
        }
        runShortcut()
        let started = Date()
        let running = isStopEnabled()
        // 완료 시점에 앱이 포그라운드면 알림 대신 진동만 재생되어 홈 화면으로 이동
        XCUIDevice.shared.press(.home)
        sleep(1)
        let liveActivity = inNotificationCenter(liveActivityStop)
        let remaining = FOCUS_DONE_SECONDS - min(FOCUS_DONE_SECONDS, UInt32(Date().timeIntervalSince(started)))
        sleep(remaining)
        let completion = inNotificationCenter(springboardText(FOCUS_DONE_TEXT))
        report("TC-TIMER-020", running && liveActivity && completion, "실행 후 정지 버튼 \(running ? "활성" : "비활성"), 알림 센터 타이머 \(liveActivity ? "표시" : "없음"), 완료 알림 \(completion ? "표시" : "없음")")
    }

    /// TC-TIMER-022에서 시작한 집중 타이머로 025, 029, 이어지는 휴식 타이머로 027, 일시정지로 026 확인
    func test3ShortcutWhileTimerActive() {
        launchIdle()
        app.terminate()
        runShortcut()
        // 앱 종료 상태라 스플래시를 지나 진행 상태가 될 때까지 대기
        let running = isStopEnabled(timeout: 30)
        let startSeconds = remainingSeconds()
        // 남은 시간이 없으면 이후 TC의 시작 시각을 계산할 수 없어 판정하지 않음
        guard startSeconds >= 0 else {
            for id in ["TC-TIMER-025", "TC-TIMER-029", "TC-TIMER-022", "TC-TIMER-027", "TC-TIMER-026"] {
                report(id, result: UNMET, "개발 패널 남은 시간 없음")
            }
            element("controls-stop").tap()
            return
        }
        // 타이머는 실행 버튼 터치보다 앱 실행, 스플래시 시간만큼 늦게 시작되어 남은 시간으로 시작 시각 계산
        let focusStarted = Date().addingTimeInterval(-Double(TIMER_SECONDS - startSeconds))
        XCUIDevice.shared.press(.home)
        sleep(1)
        let liveActivity = inNotificationCenter(liveActivityStop)

        runShortcut()
        var shown = toast.waitForExistence(timeout: 5)
        var kept = isRemainingKept(startedAt: focusStarted)
        sleep(TOAST_CHECK_SECONDS)
        var gone = !toast.exists
        report("TC-TIMER-025", shown && gone && kept && isStopEnabled(timeout: 1), "집중 타이머 진행 중 실행 후 토스트 \(shown ? "표시" : "없음"), 4초 뒤 \(gone ? "없음" : "표시"), 남은 시간 \(remainingSeconds())초 \(kept ? "유지" : "초기화")")

        runShortcut()
        shown = toast.waitForExistence(timeout: 5)
        element("controls-stop").tap()
        sleep(1)
        gone = !toast.exists
        let stillRunning = isStopEnabled(timeout: 1)
        report("TC-TIMER-029", shown && gone && stillRunning, "토스트 \(shown ? "표시" : "없음") 상태에서 정지 버튼 터치 후 토스트 \(gone ? "없음" : "표시"), 정지 버튼 \(stillRunning ? "활성" : "비활성")")

        let completion = completionBannerShown(startedAt: focusStarted)
        report("TC-TIMER-022", running && liveActivity && completion, "앱 종료 상태에서 실행 후 정지 버튼 \(running ? "활성" : "비활성"), 알림 센터 타이머 \(liveActivity ? "표시" : "없음"), 완료 알림 \(completion ? "표시" : "없음")")

        // 집중 타이머 완료 직후 휴식 타이머 진행
        let restStarted = focusStarted.addingTimeInterval(Double(TIMER_SECONDS))
        runShortcut()
        shown = toast.waitForExistence(timeout: 5)
        kept = isRemainingKept(startedAt: restStarted)
        report("TC-TIMER-027", shown && kept, "휴식 타이머 진행 중 실행 후 토스트 \(shown ? "표시" : "없음"), 남은 시간 \(remainingSeconds())초 \(kept ? "유지" : "초기화")")
        sleep(TOAST_CHECK_SECONDS)
        element("controls-stop").tap()
        sleep(1)

        element("controls-play").tap()
        sleep(2)
        element("controls-play").tap()
        sleep(1)
        let pausedSeconds = remainingSeconds()
        runShortcut()
        shown = toast.waitForExistence(timeout: 5)
        sleep(TOAST_CHECK_SECONDS)
        let afterSeconds = remainingSeconds()
        let stopEnabled = isStopEnabled(timeout: 1)
        let paused = 0 <= pausedSeconds && afterSeconds == pausedSeconds && stopEnabled
        report("TC-TIMER-026", shown && paused, "일시정지 중 실행 후 토스트 \(shown ? "표시" : "없음"), 남은 시간 \(afterSeconds)초(실행 전 \(pausedSeconds)초), 정지 버튼 \(stopEnabled ? "활성" : "비활성")")
        element("controls-stop").tap()
    }

    func test4ShortcutDuringFocusCompletion() {
        guard requestSeed("rest-zero") else {
            report("TC-TIMER-028", result: UNMET, "휴식 타이머 0분 저장 실패")
            return
        }
        launchIdle()
        element("controls-play").tap()
        let started = Date()
        XCUIDevice.shared.press(.home)
        // 완료 연출 3.5초 안에 실행하도록 단축어 앱을 미리 표시
        wait(until: Double(TIMER_SECONDS - 5), from: started)
        let tile = shortcutTile()
        wait(until: Double(TIMER_SECONDS + 1), from: started)
        let tapped = Int(Date().timeIntervalSince(started)) - TIMER_SECONDS
        tile.tap()
        let shown = toast.waitForExistence(timeout: 4)
        let running = isStopEnabled()
        // 새로 시작한 집중 타이머 판정. 실행 지연 10초 허용
        let seconds = remainingSeconds()
        report("TC-TIMER-028", tapped <= 3 && !shown && running && seconds >= TIMER_SECONDS - 10, "휴식 타이머 0분, 집중 타이머 완료 \(tapped)초 뒤 실행 후 토스트 \(shown ? "표시" : "없음"), 정지 버튼 \(running ? "활성" : "비활성"), 남은 시간 \(seconds)초")
        element("controls-stop").tap()
    }

    func test5ShortcutWithNotificationsDenied() {
        // 전제 조건이 집중/휴식 타이머 1분이므로 앞선 TC-TIMER-028의 휴식 타이머 0분 저장값을 되돌림
        guard requestSeed("default") else {
            report("TC-TIMER-030", result: UNMET, "집중/휴식 타이머 1분 저장 실패")
            return
        }
        guard setNotificationsAllowed(false) else {
            let restored = setNotificationsAllowed(true)
            report("TC-TIMER-030", result: UNMET, "설정 앱 알림 허용 끄기 실패, 알림 허용 복원 \(restored ? "완료" : "실패")")
            return
        }
        launchIdle()
        app.terminate()
        runShortcut()
        let started = Date()
        let running = isStopEnabled(timeout: 30)
        let completion = completionBannerShown(startedAt: started)
        // 복원 실패 시 다음 실행의 TC-TIMER-020 전제 조건이 깨져 결과에 함께 표시
        let restored = setNotificationsAllowed(true)
        report("TC-TIMER-030", running && !completion, "알림 권한 거부 상태에서 실행 후 정지 버튼 \(running ? "활성" : "비활성"), 완료 알림 \(completion ? "표시" : "없음"), 알림 허용 복원 \(restored ? "완료" : "실패")")
    }

    func test6ShortcutWithoutSavedMinutes() {
        guard requestSeed("no-minutes") else {
            report("TC-TIMER-024", result: UNMET, "타이머 시간 저장값 삭제 실패")
            return
        }
        app.terminate()
        runShortcut()
        let running = isStopEnabled(timeout: 30)
        let seconds = remainingSeconds()
        // 집중 타이머 기본값 25분
        report("TC-TIMER-024", running && seconds > 24 * 60, "저장값 삭제 후 실행, 정지 버튼 \(running ? "활성" : "비활성"), 남은 시간 \(seconds)초")
        element("controls-stop").tap()
    }
}
