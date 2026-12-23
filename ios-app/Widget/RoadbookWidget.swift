// Roadbook-widgets voor iPhone en iPad:
// - de timer op je beginscherm (klein en middelgroot) en op je vergrendelscherm;
// - de Live Activity: de lopende timer bovenaan je scherm (Dynamic Island) en op het vergrendelscherm.
// De stand komt van de Roadbook-app (gedeelde map). Start en Stop openen de app, die het in Roadbook uitvoert.
import ActivityKit
import SwiftUI
import WidgetKit

@main
struct RoadbookWidgets: WidgetBundle {
    var body: some Widget {
        TimerWidget()
        TimerLiveActivity()
    }
}

// MARK: - timer-widget

struct TimerEntry: TimelineEntry {
    let date: Date
    let s: TimerState
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> TimerEntry {
        TimerEntry(date: Date(), s: TimerState(on: true, start: Date().addingTimeInterval(-5400), project: "Project", client: "Klant", known: true))
    }
    func getSnapshot(in context: Context, completion: @escaping (TimerEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : TimerEntry(date: Date(), s: TimerState.load()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TimerEntry>) -> Void) {
        // de app laat de widget opnieuw laden bij elke wijziging; dit is enkel een vangnet
        completion(Timeline(entries: [TimerEntry(date: Date(), s: TimerState.load())], policy: .after(Date().addingTimeInterval(900))))
    }
}

struct TimerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RoadbookTimer", provider: Provider()) { entry in
            TimerWidgetView(entry: entry)
                .containerBackground(for: .widget) { Color(.systemBackground) }
        }
        .configurationDisplayName("Roadbook-timer")
        .description("De lopende timer, met Start en Stop.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

struct TimerWidgetView: View {
    let entry: TimerEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        switch family {
        case .accessoryInline: inline
        case .accessoryCircular: circular
        case .accessoryRectangular: rectangular
        default: home
        }
    }

    private var s: TimerState { entry.s }
    private var cc: Color { Color(hex: s.color) ?? .roadbook }
    private var title: String { (s.nr.isEmpty ? "" : "#\(s.nr) ") + s.project }

    // beginscherm: klein (tik = timerscherm) en middelgroot (met knoppen Start en Stop)
    private var home: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 5) {
                    Circle().fill(s.on ? cc : Color.secondary.opacity(0.5)).frame(width: 8, height: 8)
                    Text(s.on ? "Timer loopt" : "Roadbook").font(.caption).foregroundStyle(.secondary)
                }
                if s.on, let st = s.start {
                    Text(st, style: .timer)
                        .font(.system(size: family == .systemSmall ? 28 : 32, weight: .semibold, design: .rounded))
                        .monospacedDigit().minimumScaleFactor(0.6).lineLimit(1)
                        .foregroundStyle(Color.roadbook)
                } else {
                    Text(s.project.isEmpty ? "Geen project gekozen" : "Klaar om te starten").font(.headline).lineLimit(2)
                }
                if !s.project.isEmpty {
                    Text(title).font(.subheadline).bold().lineLimit(family == .systemSmall ? 1 : 2)
                    Text(s.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                } else if !s.known {
                    Text("Open Roadbook één keer").font(.caption).foregroundStyle(.secondary)
                }
                if !s.msg.isEmpty { Text(s.msg).font(.caption2).foregroundStyle(.red).lineLimit(2) }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if family == .systemMedium {
                VStack(spacing: 8) {
                    Spacer(minLength: 0)
                    if s.on {
                        Link(destination: Shared.stopURL) { pill("Stop", "stop.fill", .red) }
                    } else {
                        Link(destination: Shared.startURL) { pill("Start", "play.fill", .roadbook) }
                    }
                }
                .frame(width: 110)
            }
        }
        .widgetURL(Shared.timerURL)
    }

    private func pill(_ t: String, _ icon: String, _ c: Color) -> some View {
        Label(t, systemImage: icon).font(.headline).foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(c, in: Capsule())
    }

    // vergrendelscherm
    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            if s.on, let st = s.start {
                Text(st, style: .timer).font(.headline).monospacedDigit()
                Text(title.isEmpty ? "Timer loopt" : title).font(.caption).lineLimit(1)
                if !s.client.isEmpty { Text(s.client).font(.caption2).foregroundStyle(.secondary).lineLimit(1) }
            } else {
                Text("Roadbook").font(.headline)
                Text(s.project.isEmpty ? "Geen timer" : "Klaar: \(title)").font(.caption).lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(Shared.timerURL)
    }

    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            if s.on, let st = s.start {
                VStack(spacing: 0) {
                    Image(systemName: "timer").font(.caption2)
                    Text(st, style: .timer).font(.system(size: 11, weight: .semibold)).monospacedDigit()
                        .minimumScaleFactor(0.5).lineLimit(1).multilineTextAlignment(.center)
                }
                .padding(4)
            } else {
                Image(systemName: "timer").font(.title3)
            }
        }
        .widgetURL(Shared.timerURL)
    }

    private var inline: some View {
        Group {
            if s.on, let st = s.start {
                Text("⏱ \(st, style: .timer) · \(s.project)")
            } else {
                Text("Roadbook: geen timer")
            }
        }
        .widgetURL(Shared.timerURL)
    }
}

// MARK: - Live Activity (Dynamic Island en vergrendelscherm)
// Kort tikken op de timer opent Roadbook bij je dagschema; lang drukken op de Dynamic Island toont
// de timer, de knop Stop en de lopende en volgende punten uit je dagschema.

struct TimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TimerActivity.self) { ctx in
            LockScreenActivity(a: ctx.attributes, st: ctx.state, stale: ctx.isStale)
                .activitySystemActionForegroundColor(Color.roadbook)
                .widgetURL(Shared.scheduleURL)
        } dynamicIsland: { ctx in
            let cc = Color(hex: ctx.attributes.color) ?? .roadbook
            let title = (ctx.attributes.nr.isEmpty ? "" : "#\(ctx.attributes.nr) ") + ctx.attributes.project
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(ctx.state.start, style: .timer)
                        .font(.system(size: 26, weight: .semibold, design: .rounded)).monospacedDigit()
                        .foregroundStyle(Color.roadbook).lineLimit(1).minimumScaleFactor(0.7)
                        .frame(maxWidth: 130, alignment: .leading)
                        .padding(.leading, 6)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    // naast de camera: enkel de klant, kort
                    Text(ctx.attributes.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        .frame(maxWidth: 120, alignment: .trailing)
                        .padding(.trailing, 6)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 5) {
                        HStack(spacing: 6) {
                            Circle().fill(cc).frame(width: 7, height: 7)
                            Text(title).font(.subheadline.bold()).lineLimit(1)
                            Spacer(minLength: 4)
                            IconPill(title: "Stop", icon: "stop.fill", url: Shared.stopURL, color: .red)
                        }
                        SchedList(lines: ctx.state.sched, max: 3, dark: true, tight: true)
                    }
                    .padding(.horizontal, 4)
                }
            } compactLeading: {
                Image("Flightcase").resizable().scaledToFit().frame(width: 24, height: 24)
            } compactTrailing: {
                Text(ctx.state.start, style: .timer).monospacedDigit()
                    .foregroundStyle(Color.roadbook).frame(maxWidth: 56, alignment: .trailing)
            } minimal: {
                Image("Flightcase").resizable().scaledToFit().frame(width: 22, height: 22)
            }
            .widgetURL(Shared.scheduleURL)
        }
    }
}

// dagschema: de lopende regel in oranje, afgelopen regels vallen weg
struct SchedList: View {
    let lines: [SchedLine]
    let max: Int
    var dark = false
    var tight = false   // lagere regels (Dynamic Island heeft weinig hoogte)

    var body: some View {
        let v = SchedLine.visible(lines, max: max)
        VStack(spacing: tight ? 2 : 3) {
            ForEach(Array(v.enumerated()), id: \.offset) { _, r in
                HStack(spacing: 10) {
                    Text(r.line.label).font(.caption.bold()).monospacedDigit()
                        .foregroundStyle(r.now ? Color.roadbook : Color.primary)
                        .frame(width: 86, alignment: .leading)
                    Text(r.line.x).font(.caption).lineLimit(1)
                        .foregroundStyle(r.now ? Color.primary : Color.secondary)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 10).padding(.vertical, tight ? 2 : 4)
                .background(r.now ? Color.roadbook.opacity(0.22) : (dark ? Color.white.opacity(0.07) : Color.secondary.opacity(0.12)),
                            in: RoundedRectangle(cornerRadius: 8))
                .opacity(r.done ? 0.5 : 1)
            }
        }
    }
}

struct LockScreenActivity: View {
    let a: TimerActivity
    let st: TimerActivity.ContentState
    var stale = false
    @Environment(\.isLuminanceReduced) private var dim   // scherm gedimd (slaapstand, altijd-aan-scherm)

    // vergrendelscherm: enkel klant, project, de timer in stencilcijfers (zoals het Roadbook-logo) en Stop;
    // in slaapstand enkel de timer, groot
    var body: some View {
        if dim {
            HourMinute(start: st.start, stale: stale)
                .font(.custom("SairaStencilOne-Regular", size: 52)).monospacedDigit()
                .foregroundStyle(Color.roadbook).multilineTextAlignment(.center)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
        } else {
            full
        }
    }

    private var full: some View {
        let cc = Color(hex: a.color) ?? .roadbook
        return VStack(spacing: 10) {
            HStack(spacing: 10) {
                RoundedRectangle(cornerRadius: 3).fill(cc).frame(width: 5, height: 38)
                VStack(alignment: .leading, spacing: 1) {
                    Text(a.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    Text(a.project).font(.subheadline.bold()).lineLimit(1)
                }
                Spacer(minLength: 6)
                TimerDigits(start: st.start, stale: stale)
                    .font(.custom("SairaStencilOne-Regular", size: 36)).monospacedDigit()
                    .foregroundStyle(Color.roadbook).multilineTextAlignment(.trailing)
                    .lineLimit(1).minimumScaleFactor(0.7)
                    .frame(maxWidth: 150, alignment: .trailing)
            }
            ActionPill(title: "Stop", icon: "stop.fill", url: Shared.stopURL, color: .red)
        }
        .padding(12)
    }
}

// timer altijd als uren:minuten:seconden, met nullen vooraan (00:45:12, 02:15:07).
// De stopwatch van iOS zet zelf nullen vooraan, maar laat de uren weg onder het uur: dan zetten we "00:" ervoor.
// Op het uur wordt de Live Activity "verouderd" (staleDate) en tekent iOS ze opnieuw, zonder die "00:".
struct TimerDigits: View {
    let start: Date
    var stale = false

    var body: some View {
        let under1h = !stale && Date().timeIntervalSince(start) < 3600
        if #available(iOS 18.0, *) {
            let t = Text(.currentDate, format: SystemFormatStyle.Stopwatch(startingAt: start, showsHours: true, maxFieldCount: 3, maxPrecision: .seconds(1)))
            if under1h { Text("00:") + t } else { t }
        } else {
            Text(timerInterval: start...Date.distantFuture, countsDown: false, showsHours: true)
        }
    }
}

// slaapstand: enkel uren:minuten (02:15). iOS heeft daar geen notatie in cijfers voor; daarom loopt de klok
// gewoon als 02:15:07 en wordt alles na "02:15" weggeknipt. Dat kan omdat alle cijfers even breed zijn (monospacedDigit).
struct HourMinute: View {
    let start: Date
    var stale = false

    var body: some View {
        Text("00:00").opacity(0)
            .overlay(alignment: .leading) { TimerDigits(start: start, stale: stale).fixedSize() }
            .clipped()
    }
}

// knop in de Live Activity: opent Roadbook op de juiste plek
struct ActionPill: View {
    let title: String
    let icon: String
    let url: URL
    let color: Color
    var fg: Color = .white

    var body: some View {
        Link(destination: url) {
            Label(title, systemImage: icon).font(.caption.bold()).foregroundStyle(fg)
                .lineLimit(1).minimumScaleFactor(0.8)
                .frame(maxWidth: .infinity, minHeight: 30)
                .background(color, in: Capsule())
        }
    }
}

// kleine knop rechtsboven in de opengeklapte Dynamic Island
struct IconPill: View {
    let title: String
    let icon: String
    let url: URL
    let color: Color

    var body: some View {
        Link(destination: url) {
            Label(title, systemImage: icon).font(.caption2.bold()).foregroundStyle(.white)
                .lineLimit(1).fixedSize()
                .padding(.horizontal, 10).frame(height: 28)
                .background(color, in: Capsule())
        }
    }
}
