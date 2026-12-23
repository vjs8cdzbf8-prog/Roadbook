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
        var sched: [SchedLine] = []   // dagschema van vandaag (uren uit de notities in je agenda)
    }
    var project: String
    var client: String
    var nr: String
    var color: String
}

// één regel uit het dagschema: van (f), tot (t, mag leeg zijn) en wat (x)
struct SchedLine: Codable, Hashable {
    var f: String
    var t: String
    var x: String

    private static func mins(_ s: String) -> Int? {
        let p = s.split(separator: ":"); guard p.count == 2, let h = Int(p[0]), let m = Int(p[1]) else { return nil }
        return h * 60 + m
    }
    var from: Int { Self.mins(f) ?? 0 }
    var to: Int? { Self.mins(t) }
    var label: String { t.isEmpty ? f : "\(f)–\(t)" }

    // welke regels tonen: de lopende en de volgende (hoogstens max); afgelopen regels vallen weg
    static func visible(_ all: [SchedLine], max: Int, at date: Date = Date()) -> [(line: SchedLine, now: Bool, done: Bool)] {
        guard !all.isEmpty else { return [] }
        let c = Calendar.current.dateComponents([.hour, .minute], from: date), now = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        let ends = all.indices.map { i in all[i].to ?? (i + 1 < all.count ? Swift.max(all[i + 1].from, all[i].from + 15) : all[i].from + 60) }
        let first = all.indices.first { ends[$0] > now } ?? Swift.max(0, all.count - max)
        let start = Swift.min(first, Swift.max(0, all.count - max))
        return (start..<Swift.min(all.count, start + max)).map { i in
            (all[i], all[i].from <= now && ends[i] > now, ends[i] <= now)
        }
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
    static let roadbook = Color(red: 0.91, green: 0.35, blue: 0.05)
}
