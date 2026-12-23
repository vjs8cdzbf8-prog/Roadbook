// Brug tussen de webapp, de widget en de Live Activity.
// De app leest de stand van de timer uit Roadbook (window.rbTimer) en bewaart die in de gedeelde map;
// de widget toont ze. Een knop in de widget of de Live Activity opent de app met roadbook://start of roadbook://stop,
// en de app voert dat uit in Roadbook, net alsof je zelf op de knop drukt.
import ActivityKit
import Foundation
import WebKit
import WidgetKit

final class TimerBridge {
    static let shared = TimerBridge()
    private var last = ""
    private var tick: Timer?
    private var web: WKWebView { Browser.shared.webView }

    func install() {
        // stand om de paar seconden bijwerken zolang de app open is (snel de Live Activity tonen na Start) (ook als de timer op een ander toestel gestart of gestopt is)
        tick = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { _ in TimerBridge.shared.refresh() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.refresh() }
    }

    // opdracht uit de widget of de Live Activity: start, stop of enkel het timerscherm tonen
    func command(_ cmd: String, tries: Int = 40) {
        web.callAsyncJavaScript("return !!(window.rbTimer && window.rbTimer.state())", arguments: [:], in: nil, in: .page) { r in
            guard case .success(let v) = r, v as? Bool == true else {
                // Roadbook is nog aan het laden
                if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.command(cmd, tries: tries - 1) } }
                return
            }
            let action = cmd == "stop" ? "return await window.rbTimer.stop()"
                : cmd == "start" ? "return await window.rbTimer.start()"
                : "return window.rbTimer.state()"
            self.web.callAsyncJavaScript("try { show(1) } catch (e) {}\n" + action, arguments: [:], in: nil, in: .page) { r in
                if case .success(let v) = r { self.write(v, force: true) } else { self.refresh() }
            }
        }
    }

    func refresh() {
        web.callAsyncJavaScript("return window.rbTimer ? window.rbTimer.state() : null", arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r { self.write(v) }
        }
    }

    // de timer werd elders gestart of gestopt (Apple Watch): eerst de gegevens opnieuw ophalen
    func reload() {
        web.callAsyncJavaScript("return window.rbRefresh ? await window.rbRefresh() : (window.rbTimer ? window.rbTimer.state() : null)",
                                arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r { self.write(v) }
        }
    }

    private func write(_ v: Any?, force: Bool = false) {
        guard var o = v as? [String: Any] else { return }
        let key = (try? JSONSerialization.data(withJSONObject: o, options: .sortedKeys)).map { String(decoding: $0, as: UTF8.self) } ?? ""
        o["at"] = Date().timeIntervalSince1970
        if let url = Shared.state, let d = try? JSONSerialization.data(withJSONObject: o) { try? d.write(to: url, options: .atomic) }
        if force || key != last {
            last = key
            WidgetCenter.shared.reloadAllTimelines()
            updateActivity(o)
        }
    }

    // Live Activity: tonen zolang de timer loopt, weghalen zodra hij gestopt is
    private func updateActivity(_ o: [String: Any]) {
        let running = Activity<TimerActivity>.activities
        guard (o["on"] as? Bool) == true, let start = parseISO(o["start"] as? String) else {
            for a in running { Task { await a.end(nil, dismissalPolicy: .immediate) } }
            return
        }
        let attrs = TimerActivity(project: o["project"] as? String ?? "", client: o["client"] as? String ?? "",
                                  nr: o["nr"] as? String ?? "", color: o["color"] as? String ?? "")
        let sched: [SchedLine] = (o["sched"] as? [[String: Any]] ?? []).compactMap { d in
            guard let f = d["f"] as? String else { return nil }
            return SchedLine(f: f, t: d["t"] as? String ?? "", x: d["x"] as? String ?? "")
        }
        // na 1 uur "verouderd": dan tekent iOS het vergrendelscherm opnieuw, zonder "00:" vooraan (zie TimerDigits)
        let hour = start.addingTimeInterval(3600)
        let content = ActivityContent(state: TimerActivity.ContentState(start: start, sched: sched), staleDate: hour > Date() ? hour : nil)
        if let a = running.first, a.attributes == attrs {
            Task { await a.update(content) }
            return
        }
        for a in running { Task { await a.end(nil, dismissalPolicy: .immediate) } }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        _ = try? Activity.request(attributes: attrs, content: content, pushType: nil)
    }
}
