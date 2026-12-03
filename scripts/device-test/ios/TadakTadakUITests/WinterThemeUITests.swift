import XCTest

private struct Day {
    let year: Int
    let month: Int
    let day: Int

    var text: String { String(format: "%d-%02d-%02d", year, month, day) }
}

// 2027년은 윤년이 아니어서 2월 28일이 겨울 테마 기간 종료 전날
private let OUTSIDE = Day(year: 2026, month: 11, day: 30)
private let START = Day(year: 2026, month: 12, day: 1)
private let LAST = Day(year: 2027, month: 2, day: 28)
private let AFTER = Day(year: 2027, month: 3, day: 1)
private let NEXT_START = Day(year: 2027, month: 12, day: 1)

// 타이머 화면 빈 곳 4점(포인트). iPhone 12 mini(375x812) 기준
private let BACKGROUND_POINTS = [CGPoint(x: 20, y: 233), CGPoint(x: 180, y: 433), CGPoint(x: 333, y: 500), CGPoint(x: 33, y: 667)]
private let SCREEN_SIZE = CGSize(width: 375, height: 812)

/// 기기 시계 대신 앱 저장값의 테마 기준 시각 보정값으로 날짜 지정. 개발 빌드에서만 적용
/// 메서드마다 사전조건(날짜, 새로 설치 상태)을 직접 만들어 하나만 실행해도 판정 가능
final class WinterThemeUITests: DeviceUITestCase {
    // `run.sh`가 `colorTokens.json`에서 읽어 전달. 「#」을 뺀 `canvas` 토큰 값
    private let campfireCanvas = ProcessInfo.processInfo.environment["CAMPFIRE_CANVAS"] ?? ""
    private let winterCanvas = ProcessInfo.processInfo.environment["WINTER_CANVAS"] ?? ""
    private var campfire: String { "모닥불(기본)/campfire/\(campfireCanvas)" }
    private var winter: String { "겨울/winter/\(winterCanvas)" }

    /// 테마 선택 이력과 테마 기준 시각 보정값을 지워 새로 설치한 상태로 되돌림
    override func tearDown() {
        _ = requestSeed("no-theme")
        super.tearDown()
    }

    /// 저장값 변경 후 `run.sh`가 재실행한 앱이 타이머 화면을 표시할 때까지 대기
    /// 재실행 직후는 번들을 받기 전이라 스플래시도 없어, 재생 버튼이 나타난 뒤 스플래시 종료 대기
    /// - Parameter scenario: `set-e2e-timer-minutes.mjs`의 시나리오. 예: `date:2027-03-01T12:00`
    /// - Returns: 앱 재실행 확인 여부
    @discardableResult
    private func seedAndWait(_ scenario: String) -> Bool {
        let seeded = requestSeed(scenario)
        _ = element("controls-play").waitForExistence(timeout: 60)
        _ = element("splash").waitForNonExistence(timeout: 20)
        return seeded
    }

    /// 테마 기준 날짜를 `day` `hour`:`minute`로 두고 테마 선택 이력을 지워 새로 설치한 상태로 앱 실행
    @discardableResult
    private func reinstall(_ day: Day, hour: Int = 12, minute: Int = 0) -> Bool {
        seedAndWait(String(format: "no-theme:%@T%02d:%02d", day.text, hour, minute))
    }

    /// 테마 기준 날짜를 `day`로 바꾸고 앱 종료 후 다시 진입. 테마는 앱 시작 시 기준 날짜로 결정
    @discardableResult
    private func relaunch(on day: Day) -> Bool {
        seedAndWait("date:\(day.text)T12:00")
    }

    /// 앱 종료 후 다시 진입
    private func relaunch() {
        app.terminate()
        launchIdle()
    }

    /// 타이머 화면 빈 곳 4점 중 3점 이상 같은 색. 3회 캡처해도 일치하지 않으면 「불명」
    private func backgroundColor() -> String {
        for _ in 0..<3 {
            sleep(1)
            let image = XCUIScreen.main.screenshot().image
            // 스크린샷 1124x2436 화소를 3배율로 나누면 374.67포인트라 1포인트 이내 차이는 같은 크기로 판정
            guard abs(image.size.width - SCREEN_SIZE.width) < 1, abs(image.size.height - SCREEN_SIZE.height) < 1 else { return "화면 크기 \(Int(image.size.width))x\(Int(image.size.height))" }
            guard let cg = image.cgImage, let data = cg.dataProvider?.data, let bytes = CFDataGetBytePtr(data) else { return "읽기 실패" }
            // 스크린샷 화소는 RGBX 순서. 첫 3바이트가 RGB
            let colors = BACKGROUND_POINTS.map { point -> String in
                let offset = Int(point.y * image.scale) * cg.bytesPerRow + Int(point.x * image.scale) * cg.bitsPerPixel / 8
                return String(format: "%02x%02x%02x", bytes[offset], bytes[offset + 1], bytes[offset + 2])
            }
            if let (color, count) = Dictionary(colors.map { ($0, 1) }, uniquingKeysWith: +).max(by: { $0.value < $1.value }), count >= 3 { return color }
        }
        return "불명"
    }

    /// 앱 설정 창 열기. 앱 재실행 직후 화면 전환 중의 터치가 무시되어 테마 행이 보일 때까지 최대 3회 터치
    private func openSettings() {
        for _ in 0..<3 {
            element("settings").tap()
            if element("settings-theme").waitForExistence(timeout: 3) { return }
        }
    }

    /// 테마 선택 화면에서 선택 상태인 테마 ID
    private func checkedTheme() -> String {
        ["campfire", "winter"].first { element("theme-\($0)").isSelected } ?? "없음"
    }

    /// 설정 테마 행 값, 테마 선택 화면에서 선택 상태인 테마 ID, 타이머 화면 배경색. 예: `겨울/winter/` 뒤에 겨울 `canvas` 토큰 값
    private func themeState() -> String {
        let color = backgroundColor()
        let value = openThemeList()
        let checked = checkedTheme()
        element("modal-close").tap()
        sleep(1)
        return "\(value)/\(checked)/\(color)"
    }

    /// - Returns: 테마 선택 화면을 열기 전 설정 테마 행 값
    @discardableResult
    private func openThemeList() -> String {
        openSettings()
        let row = element("settings-theme")
        let value = row.label
        row.tap()
        _ = element("theme-winter").waitForExistence(timeout: 5)
        return value
    }

    private func selectTheme(_ id: String) {
        openThemeList()
        element("theme-\(id)").tap()
        element("modal-close").tap()
        sleep(1)
    }

    /// 언어 코드 또는 `system`
    private func selectLanguage(_ code: String) {
        openSettings()
        element("settings-language").tap()
        element("language-\(code)").tap()
        element("modal-close").tap()
        sleep(1)
    }

    private func reportSeeded(_ id: String, seeded: Bool, _ ok: Bool, _ evidence: String) {
        guard seeded else {
            report(id, result: UNMET, "\(evidence) 저장값 변경 실패")
            return
        }
        report(id, ok, evidence)
    }

    private func checkTheme(_ id: String, _ expected: String, _ evidence: String, seeded: Bool) {
        let state = themeState()
        reportSeeded(id, seeded: seeded, state == expected, "\(evidence) 테마 \(state)")
    }

    func test1Outside() {
        let seeded = reinstall(OUTSIDE)
        openThemeList()
        let ko = "\(element("theme-campfire").label)/\(element("theme-winter").label)/\(checkedTheme())"
        element("modal-close").tap()
        selectLanguage("en-US")
        openThemeList()
        let en = "\(element("theme-campfire").label)/\(element("theme-winter").label)"
        element("modal-close").tap()
        selectLanguage("system")
        reportSeeded("TC-SETTINGS-011", seeded: seeded, ko == "모닥불(기본)/겨울/campfire" && en == "Campfire (default)/Winter", "\(OUTSIDE.text) 새로 설치, 테마 선택 화면 \(ko), 영어 \(en)")

        selectTheme("winter")
        checkTheme("TC-SETTINGS-012", winter, "\(OUTSIDE.text) 겨울 선택 후", seeded: seeded)

        relaunch()
        checkTheme("TC-SETTINGS-013", winter, "\(OUTSIDE.text) 겨울 선택 후 앱 종료, 다시 진입 시", seeded: seeded)
    }

    /// 테마 기준 시각 23:58에 앱을 실행하고 자정이 지난 뒤 백그라운드에서 다시 전환. 자정 전 모닥불 표시도 함께 판정
    func test2MidnightCrossing() {
        // `seedAndWait` 대기가 최대 80초라 23:59로 두면 자정 전 배경색을 자정 이후에 읽을 수 있음
        let seeded = reinstall(OUTSIDE, hour: 23, minute: 58)
        let seededAt = Date()
        let before = backgroundColor()
        // 저장값은 `run.sh`가 앱 재실행 직전에 23:58로 계산해 넣어 120초 뒤 자정 경과. 재실행 시간 여유 10초
        wait(until: 130, from: seededAt)
        XCUIDevice.shared.press(.home)
        sleep(1)
        app.activate()
        sleep(2)
        let state = themeState()
        reportSeeded("TC-SETTINGS-017", seeded: seeded, before == campfireCanvas && state == campfire, "\(OUTSIDE.text) 23:58 실행 후 배경색 \(before), \(START.text) 이후 백그라운드에서 다시 전환 시 테마 \(state)")
    }

    func test3SeasonStart() {
        var seeded = reinstall(OUTSIDE)
        selectTheme("campfire")
        seeded = relaunch(on: START) && seeded
        checkTheme("TC-SETTINGS-023", winter, "\(OUTSIDE.text) 모닥불 선택 후 \(START.text) 다시 진입 시", seeded: seeded)

        seeded = reinstall(START)
        checkTheme("TC-SETTINGS-014", winter, "\(START.text) 새로 설치 후 진입 시", seeded: seeded)

        selectTheme("campfire")
        relaunch()
        checkTheme("TC-SETTINGS-018", campfire, "\(START.text) 자동 적용 중 모닥불 선택 후 앱 종료, 다시 진입 시", seeded: seeded)

        seeded = relaunch(on: NEXT_START) && seeded
        checkTheme("TC-SETTINGS-021", campfire, "\(START.text) 자동 적용 중 모닥불 선택 후 \(NEXT_START.text) 다시 진입 시", seeded: seeded)
    }

    func test4SeasonEnd() {
        var seeded = reinstall(LAST)
        checkTheme("TC-SETTINGS-015", winter, "\(LAST.text) 새로 설치 후 진입 시", seeded: seeded)

        seeded = relaunch(on: AFTER) && seeded
        let after = themeState()
        reportSeeded("TC-SETTINGS-016", seeded: seeded, after == campfire, "\(LAST.text) 자동 적용 후 \(AFTER.text) 다시 진입 시 테마 \(after)")
        seeded = relaunch(on: NEXT_START) && seeded
        let next = themeState()
        reportSeeded("TC-SETTINGS-020", seeded: seeded, after == campfire && next == winter, "\(LAST.text) 자동 적용 후 \(AFTER.text) 테마 \(after), \(NEXT_START.text) 다시 진입 시 테마 \(next)")

        seeded = reinstall(LAST)
        selectTheme("winter")
        seeded = relaunch(on: AFTER) && seeded
        checkTheme("TC-SETTINGS-019", winter, "\(LAST.text) 자동 적용 중 겨울 선택 후 \(AFTER.text) 다시 진입 시", seeded: seeded)
    }

    /// Live Activity 정지 버튼 라벨의 이미지 이름에 테마 포함. 예: `button-round-enabled-winter, icon-stop`
    func test5LiveActivity() {
        // 앱 종료 상태에서 시작하므로 `reinstall`의 타이머 화면 대기 없이 저장값만 변경
        let seeded = requestSeed("no-theme:\(START.text)T12:00")
        app.terminate()
        runShortcut()
        let running = isStopEnabled(timeout: 30)
        // 정지 버튼은 스플래시 아래에도 요소로 있어 활성 판정이 먼저 통과. 스플래시 종료 뒤 배경 캡처
        _ = element("splash").waitForNonExistence(timeout: 20)
        let color = backgroundColor()
        let liveLabel = notificationCenterLabel(liveActivityStop) ?? "없음"
        reportSeeded("TC-SETTINGS-022", seeded: seeded, running && color == winterCanvas && liveLabel.contains("-winter"), "\(START.text) 겨울 테마 앱 종료 상태에서 단축어 실행 후 정지 버튼 \(running ? "활성" : "비활성"), 타이머 화면 배경색 \(color), Live Activity \(liveLabel)")
        app.activate()
        element("controls-stop").tap()
        sleep(2)

        element("controls-play").tap()
        sleep(2)
        let lockLabel = notificationCenterLabel(liveActivityStop) ?? "없음"
        reportSeeded("TC-LOCK-SCREEN-007", seeded: seeded, lockLabel.contains("-winter"), "\(START.text) 겨울 테마 집중 타이머 시작 후 Live Activity \(lockLabel)")
        app.activate()
        element("controls-stop").tap()
    }
}
