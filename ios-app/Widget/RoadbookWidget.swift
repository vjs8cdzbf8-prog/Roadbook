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

struct TimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TimerActivity.self) { ctx in
            LockScreenActivity(a: ctx.attributes, start: ctx.state.start)
                .activitySystemActionForegroundColor(Color.roadbook)
                .widgetURL(Shared.timerURL)
        } dynamicIsland: { ctx in
            let cc = Color(hex: ctx.attributes.color) ?? .roadbook
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(ctx.attributes.project).font(.headline).lineLimit(1)
                        Text(ctx.attributes.client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    }
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(ctx.state.start, style: .timer)
                        .font(.system(size: 26, weight: .semibold, design: .rounded)).monospacedDigit()
                        .foregroundStyle(Color.roadbook).multilineTextAlignment(.trailing)
                        .frame(maxWidth: 120, alignment: .trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 8) {
                        ActionPill(title: "Onkost", icon: "plus", url: Shared.expenseURL, color: Color.white.opacity(0.18))
                        ActionPill(title: "Dagschema", icon: "list.bullet", url: Shared.scheduleURL, color: Color.white.opacity(0.18))
                        ActionPill(title: "Stop", icon: "stop.fill", url: Shared.stopURL, color: .red)
                    }
                    .padding(.top, 4)
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(cc)
            } compactTrailing: {
                Text(ctx.state.start, style: .timer).monospacedDigit()
                    .foregroundStyle(Color.roadbook).frame(maxWidth: 56, alignment: .trailing)
            } minimal: {
                Image(systemName: "timer").foregroundStyle(Color.roadbook)
            }
            .widgetURL(Shared.timerURL)
        }
    }
}

struct LockScreenActivity: View {
    let a: TimerActivity
    let start: Date

    var body: some View {
        let cc = Color(hex: a.color) ?? .roadbook
        VStack(spacing: 0) {
        HStack(spacing: 12) {
            RoundedRectangle(cornerRadius: 3).fill(cc).frame(width: 6)
            VStack(alignment: .leading, spacing: 2) {
                Text((a.nr.isEmpty ? "" : "#\(a.nr) ") + a.project).font(.headline).lineLimit(1)
                Text(a.client).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer(minLength: 8)
            Text(start, style: .timer)
                .font(.system(size: 28, weight: .semibold, design: .rounded)).monospacedDigit()
                .foregroundStyle(Color.roadbook).multilineTextAlignment(.trailing)
                .frame(maxWidth: 130, alignment: .trailing)
        }
        .padding([.horizontal, .top], 14)
        HStack(spacing: 8) {
            ActionPill(title: "Onkost", icon: "plus", url: Shared.expenseURL, color: Color.secondary.opacity(0.2), fg: .primary)
            ActionPill(title: "Dagschema", icon: "list.bullet", url: Shared.scheduleURL, color: Color.secondary.opacity(0.2), fg: .primary)
            ActionPill(title: "Stop", icon: "stop.fill", url: Shared.stopURL, color: .red)
        }
        .padding([.horizontal, .bottom], 14)
        .padding(.top, 10)
        }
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
                .frame(maxWidth: .infinity, minHeight: 34)
                .background(color, in: Capsule())
        }
    }
}
