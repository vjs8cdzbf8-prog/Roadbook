// Brug tussen de app en de widget met de lopende timer.
// De app schrijft de stand van de timer in een gedeelde map; de widget leest die en toont ze.
// Drukt je op Start of Stop in de widget, dan zet de widget een opdracht in dezelfde map
// en seint de app, die de opdracht in Roadbook uitvoert (net alsof je in de app op de knop drukt).
import AppKit
import WebKit
import WidgetKit

enum WidgetShared {
    // de echte thuismap (ook vanuit de afgeschermde widget), niet de eigen container
    static var home: URL { URL(fileURLWithPath: String(cString: getpwuid(getuid())!.pointee.pw_dir)) }
    static var dir: URL { home.appendingPathComponent("Library/Application Support/Roadbook Widget", isDirectory: true) }
    static var state: URL { dir.appendingPathComponent("timer.json") }
    static var command: URL { dir.appendingPathComponent("command.json") }
    static let signal = "be.pointsource.roadbook.widget.command"
}

final class WidgetBridge {
    static let shared = WidgetBridge()
    private var last = ""
    private var tick: Timer?
    private var web: WKWebView { Browser.shared.webView }

    func install() {
        try? FileManager.default.createDirectory(at: WidgetShared.dir, withIntermediateDirectories: true)
        CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), nil, { _, _, _, _, _ in
            DispatchQueue.main.async { WidgetBridge.shared.runCommand() }
        }, WidgetShared.signal as CFString, nil, .deliverImmediately)
        // stand regelmatig bijwerken (ook als de timer op een ander toestel gestart of gestopt is)
        tick = Timer.scheduledTimer(withTimeInterval: 20, repeats: true) { _ in WidgetBridge.shared.refresh() }
        // opgestart door een knop in de widget: die opdracht nog uitvoeren zodra Roadbook geladen is
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.runCommand() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.refresh() }
    }

    // opdracht van de widget uitvoeren (start of stop)
    func runCommand(tries: Int = 40) {
        guard let d = try? Data(contentsOf: WidgetShared.command),
              let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any],
              let cmd = o["cmd"] as? String else { return }
        let at = o["at"] as? Double ?? 0
        if Date().timeIntervalSince1970 - at > 300 { try? FileManager.default.removeItem(at: WidgetShared.command); return }  // te oud: niet meer uitvoeren
        web.callAsyncJavaScript("return !!(window.rbTimer && window.rbTimer.state())", arguments: [:], in: nil, in: .page) { r in
            guard case .success(let v) = r, v as? Bool == true else {
                // Roadbook is nog aan het laden
                if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.runCommand(tries: tries - 1) } }
                return
            }
            try? FileManager.default.removeItem(at: WidgetShared.command)
            let js = cmd == "stop" ? "return await window.rbTimer.stop()" : "return await window.rbTimer.start()"
            self.web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
                if case .success(let v) = r { self.write(v, force: true) } else { self.refresh() }
            }
        }
    }

    func refresh() {
        web.callAsyncJavaScript("return window.rbTimer ? window.rbTimer.state() : null", arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r { self.write(v) }
        }
    }

    private func write(_ v: Any?, force: Bool = false) {
        guard var o = v as? [String: Any] else { return }
        let key = (try? JSONSerialization.data(withJSONObject: o, options: .sortedKeys)).map { String(decoding: $0, as: UTF8.self) } ?? ""
        o["at"] = Date().timeIntervalSince1970
        o["app"] = true
        if let d = try? JSONSerialization.data(withJSONObject: o) { try? d.write(to: WidgetShared.state, options: .atomic) }
        if force || key != last { last = key; WidgetCenter.shared.reloadAllTimelines() }
    }

    // app gaat dicht: de widget toont dan dat Roadbook niet open is (de timer zelf blijft lopen)
    func appClosing() {
        guard let d = try? Data(contentsOf: WidgetShared.state), var o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return }
        o["app"] = false
        if let d = try? JSONSerialization.data(withJSONObject: o) { try? d.write(to: WidgetShared.state, options: .atomic) }
        WidgetCenter.shared.reloadAllTimelines()
    }
}
