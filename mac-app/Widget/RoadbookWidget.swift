// Roadbook-widget: de lopende timer, met een knop om te starten of te stoppen.
// De stand komt van de Roadbook-app (gedeelde map); de knoppen geven een opdracht aan de app.
import AppIntents
import AppKit
import SwiftUI
import WidgetKit

enum Shared {
    static var home: URL { URL(fileURLWithPath: String(cString: getpwuid(getuid())!.pointee.pw_dir)) }
    static var dir: URL { home.appendingPathComponent("Library/Application Support/Roadbook Widget", isDirectory: true) }
    static var state: URL { dir.appendingPathComponent("timer.json") }
    static var command: URL { dir.appendingPathComponent("command.json") }
    static let signal = "be.pointsource.roadbook.widget.command"
    static let appID = "be.pointsource.roadbook"
}

struct TimerState {
    var on = false
    var start: Date?
    var project = ""
    var client = ""
    var nr = ""
    var color = ""
    var msg = ""
    var app = false     // Roadbook-app open
    var known = false   // er is al een stand bewaard

    static func load() -> TimerState {
        var s = TimerState()
        guard let d = try? Data(contentsOf: Shared.state), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return s }
        s.known = true
        s.on = o["on"] as? Bool ?? false
        if let t = o["start"] as? String, !t.isEmpty {
            let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            s.start = f.date(from: t) ?? ISO8601DateFormatter().date(from: t)
        }
        s.project = o["project"] as? String ?? ""
        s.client = o["client"] as? String ?? ""
        s.nr = o["nr"] as? String ?? ""
        s.color = o["color"] as? String ?? ""
        s.msg = o["msg"] as? String ?? ""
        let at = o["at"] as? Double ?? 0
        s.app = (o["app"] as? Bool ?? false) && Date().timeIntervalSince1970 - at < 120
        return s
    }
}

// opdracht aan de Roadbook-app geven; is ze niet open, dan wordt ze geopend en voert ze de opdracht uit
func sendCommand(_ cmd: String) {
    try? FileManager.default.createDirectory(at: Shared.dir, withIntermediateDirectories: true)
    let o: [String: Any] = ["cmd": cmd, "at": Date().timeIntervalSince1970]
    if let d = try? JSONSerialization.data(withJSONObject: o) { try? d.write(to: Shared.command, options: .atomic) }
    // meteen tonen in de widget; de app zet daarna de echte stand
    if let d = try? Data(contentsOf: Shared.state), var s = try? JSONSerialization.jsonObject(with: d) as? [String: Any] {
        s["on"] = cmd == "start"
        s["start"] = cmd == "start" ? ISO8601DateFormatter().string(from: Date()) : ""
        s["msg"] = ""
        if let d = try? JSONSerialization.data(withJSONObject: s) { try? d.write(to: Shared.state, options: .atomic) }
    }
    if NSRunningApplication.runningApplications(withBundleIdentifier: Shared.appID).isEmpty,
       let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: Shared.appID) {
        let cfg = NSWorkspace.OpenConfiguration(); cfg.activates = false
        NSWorkspace.shared.openApplication(at: url, configuration: cfg)
    } else {
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(Shared.signal as CFString), nil, nil, true)
    }
}

struct StartTimerIntent: AppIntent {
    static var title: LocalizedStringResource = "Timer starten"
    func perform() async throws -> some IntentResult { sendCommand("start"); return .result() }
}
struct StopTimerIntent: AppIntent {
    static var title: LocalizedStringResource = "Timer stoppen"
    func perform() async throws -> some IntentResult { sendCommand("stop"); return .result() }
}

struct TimerEntry: TimelineEntry {
    let date: Date
    let s: TimerState
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> TimerEntry {
        TimerEntry(date: Date(), s: TimerState(on: true, start: Date().addingTimeInterval(-5400), project: "Project", client: "Klant", app: true, known: true))
    }
    func getSnapshot(in context: Context, completion: @escaping (TimerEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : TimerEntry(date: Date(), s: TimerState.load()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TimerEntry>) -> Void) {
        // de app laat de widget opnieuw laden bij elke wijziging; dit is enkel een vangnet
        completion(Timeline(entries: [TimerEntry(date: Date(), s: TimerState.load())], policy: .after(Date().addingTimeInterval(600))))
    }
}

extension Color {
    init?(hex: String) {
        var h = hex.trimmingCharacters(in: .whitespaces)
        if h.hasPrefix("#") { h.removeFirst() }
        if h.count == 3 { h = h.map { "\($0)\($0)" }.joined() }
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
}

let accent = Color(red: 0.91, green: 0.35, blue: 0.05)

struct TimerWidgetView: View {
    let entry: TimerEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        let s = entry.s, cc = Color(hex: s.color) ?? accent
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 5) {
                Circle().fill(s.on ? cc : Color.secondary.opacity(0.5)).frame(width: 8, height: 8)
                Text(s.on ? "Timer loopt" : "Roadbook").font(.caption).foregroundStyle(.secondary)
                Spacer(minLength: 0)
            }
            if s.on, let st = s.start {
                Text(st, style: .timer).font(.system(size: family == .systemSmall ? 26 : 32, weight: .semibold, design: .rounded))
                    .monospacedDigit().minimumScaleFactor(0.6).lineLimit(1)
            } else {
                Text(s.project.isEmpty ? "Geen project gekozen" : "Klaar om te starten").font(.headline).lineLimit(2)
            }
            if !s.project.isEmpty {
                Text((s.nr.isEmpty ? "" : "#\(s.nr) ") + s.project).font(.subheadline).bold().lineLimit(family == .systemSmall ? 1 : 2)
                Text(s.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            } else if !s.known {
                Text("Open Roadbook één keer").font(.caption).foregroundStyle(.secondary)
            }
            if !s.msg.isEmpty { Text(s.msg).font(.caption2).foregroundStyle(.red).lineLimit(2) }
            Spacer(minLength: 0)
            if s.on {
                Button(intent: StopTimerIntent()) { Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity) }
                    .tint(.red)
            } else {
                Button(intent: StartTimerIntent()) { Label("Start", systemImage: "play.fill").frame(maxWidth: .infinity) }
                    .tint(accent).disabled(s.project.isEmpty && s.known)
            }
        }
        .containerBackground(for: .widget) { Color(nsColor: .windowBackgroundColor) }
    }
}

struct RoadbookTimerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RoadbookTimer", provider: Provider()) { TimerWidgetView(entry: $0) }
            .configurationDisplayName("Roadbook-timer")
            .description("De lopende timer, met Start en Stop.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct RoadbookWidgets: WidgetBundle {
    var body: some Widget { RoadbookTimerWidget() }
}
