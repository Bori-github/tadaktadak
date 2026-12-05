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

    /// TC-TIMER-022로 시작한 집중 타이머에서 TC-TIMER-025, 029, 휴식 타이머에서 TC-TIMER-025 확인
    func test3ShortcutWhileTimerActive() {
        launchIdle()
        app.terminate()
        runShortcut()
        // 앱 종료 상태라 스플래시를 지나 진행 상태가 될 때까지 대기
        let running = isStopEnabled(timeout: 30)
        let readStarted = Date()
        let startSeconds = liveActivityRemainingSeconds()
        let liveActivity = startSeconds >= 0
        // 남은 시간이 없으면 이후 TC의 시작 시각을 계산할 수 없어 판정하지 않음
        guard liveActivity else {
            for id in ["TC-TIMER-025", "TC-TIMER-029", "TC-TIMER-022"] {
                report(id, result: UNMET, "Live Activity 남은 시간 없음")
            }
            app.activate()
            element("controls-stop").tap()
            return
        }
        // 타이머는 실행 버튼 터치보다 앱 실행, 스플래시 시간만큼 늦게 시작되어 남은 시간으로 시작 시각 계산
        // `readRemaining`도 조회 시작 시각 기준이라 알림 센터 진입 지연 상쇄
        let focusStarted = readStarted.addingTimeInterval(-Double(TIMER_SECONDS - startSeconds))

        runShortcut()
        var shown = toast.waitForExistence(timeout: 5)
        sleep(TOAST_CHECK_SECONDS)
        var gone = !toast.exists
        let focusRunning = isStopEnabled(timeout: 1)
        var remaining = readRemaining(startedAt: focusStarted)
        report("TC-TIMER-025", shown && gone && remaining.kept && focusRunning, "집중 타이머 진행 중 실행 후 토스트 \(shown ? "표시" : "없음"), 4초 뒤 \(gone ? "없음" : "표시"), 남은 시간 \(remaining.seconds)초 \(remaining.kept ? "유지" : "초기화")")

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
        remaining = readRemaining(startedAt: restStarted)
        report("TC-TIMER-025", shown && remaining.kept, "휴식 타이머 진행 중 실행 후 토스트 \(shown ? "표시" : "없음"), 남은 시간 \(remaining.seconds)초 \(remaining.kept ? "유지" : "초기화")")
        app.activate()
        element("controls-stop").tap()
    }

    func test5ShortcutWithNotificationsDenied() {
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
}
