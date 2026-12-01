import XCTest

private let UNMET = "전제 조건 미충족"

/// `TC ID`, 결과, 근거를 탭 문자(`\t`)로 구분해 한 줄 출력. `run.sh`가 `REPORT` 접두어로 수집
private func report(_ id: String, result: String, _ evidence: String) {
    print("REPORT\t\(id)\t\(result)\t\(evidence)")
}

private func report(_ id: String, _ ok: Bool, _ evidence: String) {
    report(id, result: ok ? "통과" : "불일치", evidence)
}

private let SHORTCUT_LABEL = "타닥타닥 시작"
private let SHORTCUT_LABEL_EN = "Start Tadak Tadak"
private let APP_NAME = "타닥타닥"
private let APP_NAME_EN = "Tadak Tadak"
private let FOCUS_DONE_TEXT = "집중 끝!"
// 전제 조건이 집중 타이머 1분이므로 완료 처리 여유 5초를 더함
private let FOCUS_DONE_SECONDS: UInt32 = 65
// 전제 조건이 집중/휴식 타이머 1분이므로 60초
private let TIMER_SECONDS = 60
// 토스트 표시 3.5초에 여유 0.5초
private let TOAST_CHECK_SECONDS: UInt32 = 4
// 단축어 실행부터 남은 시간을 읽기까지의 지연 허용
private let READ_DELAY_SECONDS = 3

final class ShortcutUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "com.boriguri.tadaktadak")
    private let shortcuts = XCUIApplication(bundleIdentifier: "com.apple.shortcuts")
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let spotlight = XCUIApplication(bundleIdentifier: "com.apple.Spotlight")

    override func setUp() {
        continueAfterFailure = true
    }

    private func element(_ id: String) -> XCUIElement {
        app.descendants(matching: .any)[id].firstMatch
    }

    private func springboardText(_ text: String) -> XCUIElement {
        springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    /// 앱을 실행하고 타이머가 진행/일시정지 상태이면 정지
    private func launchIdle() {
        app.launch()
        _ = element("controls-play").waitForExistence(timeout: 60)
        // 권한을 선택하지 않은 상태면 첫 실행마다 알림 권한 요청 창 표시
        let allow = springboard.alerts.buttons["허용"]
        if allow.waitForExistence(timeout: 5) { allow.tap() }
        // 스플래시가 재생 버튼을 덮는 동안의 터치는 무시됨
        _ = element("splash").waitForNonExistence(timeout: 20)
        let stop = element("controls-stop")
        if stop.exists && stop.isEnabled {
            stop.tap()
            sleep(1)
        }
    }

    /// 단축어 앱 「보관함 > 앱 > 타닥타닥」 화면의 단축어 실행 버튼. iOS 27부터 앱 단축어는 「모든 단축어」에 표시되지 않음
    private func shortcutTile(_ label: String = SHORTCUT_LABEL, app appName: String = APP_NAME) -> XCUIElement {
        shortcuts.activate()
        // 단축어 앱은 마지막으로 연 화면에서 시작되어, 다른 화면이면 보관함 첫 화면까지 뒤로 이동
        if !shortcuts.navigationBars[appName].waitForExistence(timeout: 3) {
            let back = shortcuts.navigationBars.buttons["BackButton"]
            for _ in 0..<3 where back.exists {
                back.tap()
                sleep(1)
            }
            // 「앱」 영역이 보관함 아래쪽이라 보일 때까지 스크롤
            let appRow = shortcuts.buttons.matching(NSPredicate(format: "label == %@", appName)).firstMatch
            for _ in 0..<10 {
                if appRow.exists && appRow.isHittable { break }
                shortcuts.swipeUp()
                sleep(1)
            }
            appRow.tap()
        }
        let name = shortcuts.staticTexts[label]
        _ = name.waitForExistence(timeout: 5)
        return name.exists ? shortcuts.buttons["play.fill"].firstMatch : name
    }

    private var toast: XCUIElement { element("start-rejected-toast") }

    // Live Activity 정지 버튼 라벨은 `targets/widget/TimerLiveActivity.swift`의 이미지 이름
    private var liveActivityStop: XCUIElement {
        springboard.buttons.matching(NSPredicate(format: "label CONTAINS 'icon-stop'")).firstMatch
    }

    /// 홈 화면으로 이동해 단축어 앱의 「타닥타닥 시작」 실행
    private func runShortcut() {
        XCUIDevice.shared.press(.home)
        sleep(1)
        shortcutTile().tap()
    }

    /// 진행/일시정지 상태라 정지 버튼이 활성인지. 단축어 실행 직후는 앱 전환과 스플래시를 지날 때까지 대기
    private func isStopEnabled(timeout: TimeInterval = 10) -> Bool {
        let stop = element("controls-stop")
        // `XCTNSPredicateExpectation`은 약 1초 간격으로 확인해 1초 제한 시간에서 실패하므로 현재 상태 먼저 확인
        if stop.exists && stop.isEnabled { return true }
        let enabled = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == true AND isEnabled == true"), object: stop)
        return XCTWaiter.wait(for: [enabled], timeout: timeout) == .completed
    }

    /// 개발 패널의 남은 시간(초). 값이 없으면 -1
    private func remainingSeconds() -> Int {
        Int(element("remaining-seconds").label) ?? -1
    }

    private func isRemainingKept(startedAt: Date) -> Bool {
        let expected = TIMER_SECONDS - Int(Date().timeIntervalSince(startedAt))
        let seconds = remainingSeconds()
        return 0 <= seconds && seconds <= expected + READ_DELAY_SECONDS
    }

    private func wait(until seconds: Double, from start: Date) {
        let left = seconds - Date().timeIntervalSince(start)
        if left > 0 { usleep(UInt32(left * 1_000_000)) }
    }

    /// `run.sh`에 저장값 변경 요청 후 `run.sh`가 앱을 종료, 재실행할 때까지 대기
    /// 저장값이 기기의 앱 데이터 폴더에 있어 Mac에서만 변경 가능
    /// - Parameter scenario: `set-e2e-timer-minutes.mjs`의 시나리오. `default`는 집중/휴식 타이머 1분
    /// - Returns: 앱 종료와 재실행 확인 여부
    private func requestSeed(_ scenario: String) -> Bool {
        app.activate()
        print("SEED\t\(scenario)")
        // 표준 출력이 터미널이 아니면 버퍼에 남아 `run.sh`가 요청을 읽지 못하므로 즉시 출력
        fflush(stdout)
        return app.wait(for: .notRunning, timeout: 60) && app.wait(for: .runningForeground, timeout: 60)
    }

    /// 알림 센터의 이전 완료 알림과 구분하도록 완료 시점의 홈 화면 배너로 확인
    private func completionBannerShown(startedAt: Date) -> Bool {
        XCUIDevice.shared.press(.home)
        wait(until: Double(TIMER_SECONDS - 2), from: startedAt)
        return springboardText(FOCUS_DONE_TEXT).waitForExistence(timeout: 10)
    }

    /// - Returns: 스위치 값 적용 여부
    @discardableResult
    private func setNotificationsAllowed(_ allowed: Bool) -> Bool {
        let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
        settings.terminate()
        settings.launch()
        let search = settings.searchFields.firstMatch
        _ = search.waitForExistence(timeout: 5)
        search.tap()
        search.typeText(APP_NAME)
        let appSettings = settings.buttons.matching(NSPredicate(format: "identifier CONTAINS 'com.boriguri.tadaktadak'")).firstMatch
        _ = appSettings.waitForExistence(timeout: 5)
        appSettings.tap()
        settings.buttons["NOTIFICATIONS"].tap()
        let toggle = settings.switches["ALLOW_NOTIFICATIONS_ID"]
        _ = toggle.waitForExistence(timeout: 5)
        // 스위치 요소가 행 전체 너비라 토글이 있는 오른쪽 끝 터치
        if (toggle.value as? String == "1") != allowed { toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap() }
        sleep(1)
        let applied = (toggle.value as? String == "1") == allowed
        settings.terminate()
        return applied
    }

    /// 알림 센터를 열어 `target` 표시 여부 확인 후 닫기
    /// 드래그 후 알림 센터가 열리지 않는 경우가 있어 최대 3회 시도
    private func inNotificationCenter(_ target: XCUIElement) -> Bool {
        for _ in 0..<3 {
            springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0))
                .press(forDuration: 0.01, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.7)), withVelocity: .fast, thenHoldForDuration: 0)
            sleep(2)
            let found = target.exists
            XCUIDevice.shared.press(.home)
            sleep(1)
            if found { return true }
        }
        return false
    }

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
