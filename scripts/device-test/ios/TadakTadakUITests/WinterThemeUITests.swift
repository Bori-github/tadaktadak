import XCTest

// 화면 크기(포인트)별 타이머 화면 배경색 판정 좌표 4점
private let BACKGROUND_POINTS: [(screen: CGSize, points: [CGPoint])] = [
    // iPhone 12 mini
    (CGSize(width: 375, height: 812), [CGPoint(x: 20, y: 233), CGPoint(x: 180, y: 433), CGPoint(x: 333, y: 500), CGPoint(x: 33, y: 667)]),
    // iPad Pro 11형 2세대. 왼쪽은 PiP 영상과 겹칠 수 있어 오른쪽, 상단 중앙
    (CGSize(width: 834, height: 1194), [CGPoint(x: 417, y: 180), CGPoint(x: 794, y: 300), CGPoint(x: 774, y: 560), CGPoint(x: 714, y: 950)]),
]

/// 날짜와 무관한 테마 선택 케이스. 날짜 조건 케이스는 iOS 기기 날짜를 변경할 수 없어 Jest와 Android `theme.sh`가 확인
/// 메서드마다 사전조건(새로 설치 상태)을 직접 만들어 하나만 실행해도 판정 가능
final class WinterThemeUITests: DeviceUITestCase {
    // `run.sh`가 `colorTokens.json`에서 읽어 전달. 「#」을 뺀 `canvas` 토큰 값
    private let winterCanvas = ProcessInfo.processInfo.environment["WINTER_CANVAS"] ?? ""
    private var winter: String { "겨울/winter/\(winterCanvas)" }

    /// 테마 선택 이력을 지워 새로 설치한 상태로 되돌림
    override func tearDown() {
        _ = requestSeed("no-theme")
        super.tearDown()
    }

    /// 테마 선택 이력을 지워 새로 설치한 상태로 앱을 재실행한 뒤 타이머 화면 표시까지 대기
    /// 재실행 직후는 번들을 받기 전이라 스플래시도 없어, 재생 버튼이 나타난 뒤 스플래시 종료 대기
    /// - Returns: 앱 재실행 확인 여부
    private func reinstall() -> Bool {
        let seeded = requestSeed("no-theme")
        _ = element("controls-play").waitForExistence(timeout: 60)
        _ = element("splash").waitForNonExistence(timeout: 20)
        dismissAppIconAlert()
        return seeded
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
            guard let points = BACKGROUND_POINTS.first(where: { abs(image.size.width - $0.screen.width) < 1 && abs(image.size.height - $0.screen.height) < 1 })?.points else { return "화면 크기 \(Int(image.size.width))x\(Int(image.size.height))" }
            guard let cg = image.cgImage, let data = cg.dataProvider?.data, let bytes = CFDataGetBytePtr(data) else { return "읽기 실패" }
            // 스크린샷 화소는 RGBX 순서. 첫 3바이트가 RGB
            let colors = points.map { point -> String in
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
        dismissAppIconAlert()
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

    /// 모닥불 선택으로 사전조건 「모닥불 테마 표시 중」을 날짜와 무관하게 만든 뒤 겨울 선택
    func test1SelectWinter() {
        let seeded = reinstall()
        selectTheme("campfire")
        selectTheme("winter")
        checkTheme("TC-SETTINGS-012", winter, "모닥불 선택 후 겨울 선택 시", seeded: seeded)

        relaunch()
        checkTheme("TC-SETTINGS-013", winter, "겨울 선택 후 앱 종료, 다시 진입 시", seeded: seeded)
    }

    /// Live Activity 정지 버튼 라벨의 이미지 이름에 테마 포함. 예: `button-round-enabled-winter, icon-stop`
    func test2LiveActivity() {
        let seeded = reinstall()
        selectTheme("winter")
        element("controls-play").tap()
        sleep(2)
        let lockLabel = notificationCenterLabel(liveActivityStop) ?? "없음"
        reportSeeded("TC-LOCK-SCREEN-007", seeded: seeded, lockLabel.contains("-winter"), "겨울 선택 후 집중 타이머 시작 시 Live Activity \(lockLabel)")
        app.activate()
        element("controls-stop").tap()
    }
}
