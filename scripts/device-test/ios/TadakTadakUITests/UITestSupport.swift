import XCTest

let UNMET = "전제 조건 미충족"

/// `TC ID`, 결과, 근거를 탭 문자(`\t`)로 구분해 한 줄 출력. `run.sh`가 `REPORT` 접두어로 수집
func report(_ id: String, result: String, _ evidence: String) {
    print("REPORT\t\(id)\t\(result)\t\(evidence)")
}

func report(_ id: String, _ ok: Bool, _ evidence: String) {
    report(id, result: ok ? "통과" : "불일치", evidence)
}

let SHORTCUT_LABEL = "타닥타닥 시작"
let SHORTCUT_LABEL_EN = "Start Tadak Tadak"
let APP_NAME = "타닥타닥"
let APP_NAME_EN = "Tadak Tadak"
let FOCUS_DONE_TEXT = "집중 끝!"
// 전제 조건이 집중 타이머 1분이므로 완료 처리 여유 5초를 더함
let FOCUS_DONE_SECONDS: UInt32 = 65
// 전제 조건이 집중/휴식 타이머 1분이므로 60초
let TIMER_SECONDS = 60
// 토스트 표시 3.5초에 여유 0.5초
let TOAST_CHECK_SECONDS: UInt32 = 4
// 남은 시간 `m:ss`의 초 미만 절사 오차 허용
let REMAINING_TOLERANCE_SECONDS = 3

/// 실기기 UI 테스트 공통 앱 핸들과 조작
class DeviceUITestCase: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.boriguri.tadaktadak")
    let shortcuts = XCUIApplication(bundleIdentifier: "com.apple.shortcuts")
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let spotlight = XCUIApplication(bundleIdentifier: "com.apple.Spotlight")

    override func setUp() {
        continueAfterFailure = true
    }

    func element(_ id: String) -> XCUIElement {
        app.descendants(matching: .any)[id].firstMatch
    }

    func springboardText(_ text: String) -> XCUIElement {
        springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    /// 앱을 실행하고 타이머가 진행/일시정지 상태이면 정지
    func launchIdle() {
        app.launch()
        _ = element("controls-play").waitForExistence(timeout: 60)
        // 개발 패널(`throw-error`)은 개발 빌드에만 표시
        if element("throw-error").exists { print("WARN\t경고: 개발 빌드. 릴리즈 빌드로 실행 필요") }
        // 권한을 선택하지 않은 상태면 첫 실행마다 알림 권한 요청 창 표시
        let allow = springboard.alerts.buttons["허용"]
        if allow.waitForExistence(timeout: 5) { allow.tap() }
        // 스플래시가 재생 버튼을 덮는 동안의 터치는 무시됨
        _ = element("splash").waitForNonExistence(timeout: 20)
        dismissAppIconAlert()
        let stop = element("controls-stop")
        if stop.exists && stop.isEnabled {
            stop.tap()
            sleep(1)
        }
    }

    /// 단축어 앱 「보관함 > 앱 > 타닥타닥」 화면의 단축어 실행 버튼. iOS 27부터 앱 단축어는 「모든 단축어」에 표시되지 않음
    func shortcutTile(_ label: String = SHORTCUT_LABEL, app appName: String = APP_NAME) -> XCUIElement {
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

    /// 앱이 표시 테마에 맞춰 아이콘을 변경할 때 표시되는 시스템 알림 닫기
    func dismissAppIconAlert() {
        let alert = springboard.alerts.containing(NSPredicate(format: "label CONTAINS '아이콘을 변경했습니다'")).firstMatch
        guard alert.waitForExistence(timeout: 3) else { return }
        // 버튼: 「확인」
        alert.buttons.firstMatch.tap()
        // 알림이 닫히는 동안 앱 터치가 무시되어 닫힐 때까지 대기
        _ = alert.waitForNonExistence(timeout: 5)
    }

    var toast: XCUIElement { element("start-rejected-toast") }

    // Live Activity 정지 버튼 라벨은 `targets/widget/TimerLiveActivity.swift`의 이미지 이름
    var liveActivityStop: XCUIElement {
        springboard.buttons.matching(NSPredicate(format: "label CONTAINS 'icon-stop'")).firstMatch
    }

    /// 홈 화면으로 이동해 단축어 앱의 「타닥타닥 시작」 실행
    func runShortcut() {
        XCUIDevice.shared.press(.home)
        sleep(1)
        shortcutTile().tap()
    }

    /// 진행/일시정지 상태라 정지 버튼이 활성인지. 단축어 실행 직후는 앱 전환과 스플래시를 지날 때까지 대기
    func isStopEnabled(timeout: TimeInterval = 10) -> Bool {
        let stop = element("controls-stop")
        // `XCTNSPredicateExpectation`은 약 1초 간격으로 확인해 1초 제한 시간에서 실패하므로 현재 상태 먼저 확인
        if stop.exists && stop.isEnabled { return true }
        let enabled = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == true AND isEnabled == true"), object: stop)
        return XCTWaiter.wait(for: [enabled], timeout: timeout) == .completed
    }

    // 24시간제 알림 센터 시각(「14:34」) 제외. 정지 버튼 frame의 Y 범위 안 텍스트만 조회
    private func liveActivityRemainingLabel() -> String? {
        let stop = liveActivityStop
        guard stop.exists else { return nil }
        let row = stop.frame
        return springboard.staticTexts.matching(NSPredicate(format: "label MATCHES '^[0-9]+:[0-9]{2}$'")).allElementsBoundByIndex
            .first { (row.minY...row.maxY).contains($0.frame.midY) }?.label
    }

    /// 홈 화면 이동, 알림 센터 열기/닫기 포함
    /// - Returns: 남은 시간(초)과 조회 시각. 미표시 시 `nil`
    func liveActivityRemaining() -> (seconds: Int, at: Date)? {
        XCUIDevice.shared.press(.home)
        sleep(1)
        return readNotificationCenter { () -> (seconds: Int, at: Date)? in
            let parts = self.liveActivityRemainingLabel()?.split(separator: ":").compactMap { Int($0) } ?? []
            return parts.count == 2 ? (parts[0] * 60 + parts[1], Date()) : nil
        }
    }

    /// - Returns: Live Activity 남은 시간(초, 미표시 시 -1), 조회 시각 기준 예상 남은 시간 이하 여부
    func readRemaining(startedAt: Date) -> (seconds: Int, kept: Bool) {
        guard let read = liveActivityRemaining() else { return (-1, false) }
        let expected = TIMER_SECONDS - Int(read.at.timeIntervalSince(startedAt))
        // 종료된 타이머의 Live Activity(「0:00」) 제외
        return (read.seconds, 0 < read.seconds && read.seconds <= expected + REMAINING_TOLERANCE_SECONDS)
    }

    func wait(until seconds: Double, from start: Date) {
        let left = seconds - Date().timeIntervalSince(start)
        if left > 0 { usleep(UInt32(left * 1_000_000)) }
    }

    /// `run.sh`에 저장값 변경 요청 후 `run.sh`가 앱을 종료, 재실행할 때까지 대기
    /// 저장값이 기기의 앱 데이터 폴더에 있어 Mac에서만 변경 가능
    /// - Parameter scenario: `set-e2e-timer-minutes.mjs`의 `SCENARIOS` 키
    /// - Returns: 앱 종료와 재실행 확인 여부
    func requestSeed(_ scenario: String) -> Bool {
        app.activate()
        print("SEED\t\(scenario)")
        // 표준 출력이 터미널이 아니면 버퍼에 남아 `run.sh`가 요청을 읽지 못하므로 즉시 출력
        fflush(stdout)
        return app.wait(for: .notRunning, timeout: 60) && app.wait(for: .runningForeground, timeout: 60)
    }

    /// 알림 센터의 이전 완료 알림과 구분하도록 완료 시점의 홈 화면 배너로 확인
    func completionBannerShown(startedAt: Date) -> Bool {
        XCUIDevice.shared.press(.home)
        wait(until: Double(TIMER_SECONDS - 2), from: startedAt)
        return springboardText(FOCUS_DONE_TEXT).waitForExistence(timeout: 10)
    }

    /// - Returns: 스위치 값 적용 여부
    @discardableResult
    func setNotificationsAllowed(_ allowed: Bool) -> Bool {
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
    func inNotificationCenter(_ target: XCUIElement) -> Bool {
        notificationCenterLabel(target) != nil
    }

    func notificationCenterLabel(_ target: XCUIElement) -> String? {
        readNotificationCenter { target.exists ? target.label : nil }
    }

    /// 드래그 제스처로 알림 센터가 열리지 않는 경우 대비, 최대 3회 시도
    /// - Returns: `read` 결과. 3회 모두 `nil`이면 `nil`
    func readNotificationCenter<T>(_ read: () -> T?) -> T? {
        for _ in 0..<3 {
            springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0))
                .press(forDuration: 0.01, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.7)), withVelocity: .fast, thenHoldForDuration: 0)
            sleep(2)
            let value = read()
            XCUIDevice.shared.press(.home)
            sleep(1)
            if value != nil { return value }
        }
        return nil
    }
}
