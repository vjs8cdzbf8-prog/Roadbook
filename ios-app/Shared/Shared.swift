// Gedeeld tussen de app en de widget: waar de stand van de timer staat, hoe je ze leest,
// en de gegevens van de Live Activity (de lopende timer bovenaan je scherm en op het vergrendelscherm).
import ActivityKit
import Foundation
import SwiftUI

enum Shared {
    // gedeelde map van de app en de widget (App Group); dezelfde naam staat in beide .entitlements-bestanden
    static let group = "group.be.pointsource.roadbook"
    static var state: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("timer.json")
    }
    // links die de app opent vanuit de widget of de Live Activity
    static let startURL = URL(string: "roadbook://start")!
    static let stopURL = URL(string: "roadbook://stop")!
    static let timerURL = URL(string: "roadbook://timer")!
    static let expenseURL = URL(string: "roadbook://onkost")!
    static let scheduleURL = URL(string: "roadbook://schema")!
}

func parseISO(_ s: String?) -> Date? {
    guard let s, !s.isEmpty else { return nil }
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f.date(from: s) ?? ISO8601DateFormatter().date(from: s)
}

struct TimerState {
    var on = false
    var start: Date?
    var project = ""
    var client = ""
    var nr = ""
    var color = ""
    var msg = ""
    var known = false   // de app heeft al eens een stand bewaard

    static func load() -> TimerState {
        var s = TimerState()
        guard let url = Shared.state, let d = try? Data(contentsOf: url),
              let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return s }
        s.known = true
        s.on = o["on"] as? Bool ?? false
        s.start = parseISO(o["start"] as? String)
        s.project = o["project"] as? String ?? ""
        s.client = o["client"] as? String ?? ""
        s.nr = o["nr"] as? String ?? ""
        s.color = o["color"] as? String ?? ""
        s.msg = o["msg"] as? String ?? ""
        return s
    }
}

// Live Activity: wat vast is (project, klant) en wat kan veranderen (begin van de timer)
struct TimerActivity: ActivityAttributes, Hashable {
    struct ContentState: Codable, Hashable {
        var start: Date
    }
    var project: String
    var client: String
    var nr: String
    var color: String
}

extension Color {
    init?(hex: String) {
        var h = hex.trimmingCharacters(in: .whitespaces)
        if h.hasPrefix("#") { h.removeFirst() }
        if h.count == 3 { h = h.map { "\($0)\($0)" }.joined() }
        guard h.count == 6, let v = UInt32(h, radix: 16) else { return nil }
        self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
    static let roadbook = Color(red: 0.91, green: 0.35, blue: 0.05)
}
