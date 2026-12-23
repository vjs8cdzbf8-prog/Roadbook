// Roadbook op de Apple Watch: de lopende timer met Stop, of een project kiezen en starten.
import SwiftUI

@main
struct RoadbookWatchApp: App {
    @StateObject private var store = WatchStore()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            NavigationStack { HomeView() }
                .environmentObject(store)
                .task { await store.refresh() }
                .onChange(of: phase) { _, p in if p == .active { Task { await store.refresh() } } }
        }
    }
}

let rbOrange = Color(red: 0.91, green: 0.35, blue: 0.05)

extension Color {
    init(rbHex: String) {
        var h = rbHex.trimmingCharacters(in: .whitespaces)
        if h.hasPrefix("#") { h.removeFirst() }
        let v = UInt32(h, radix: 16) ?? 0xe8590c
        self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
    }
}

struct HomeView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        Group {
            #if DEBUG
            if store.previewScreen == "clients" { ClientList() }
            else if store.previewScreen == "projects", let c = store.clients.first { ProjectList(c: c) }
            else if !store.linked { NotLinked() }
            else if let r = store.running { RunningView(r: r) }
            else { StartView() }
            #else
            if !store.linked { NotLinked() }
            else if let r = store.running { RunningView(r: r) }
            else { StartView() }
            #endif
        }
        .navigationTitle("Roadbook")
    }
}

struct NotLinked: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                Image(systemName: "iphone.and.arrow.forward").font(.title2).foregroundStyle(rbOrange)
                Text("Open Roadbook op je iPhone om je Watch te koppelen.").multilineTextAlignment(.center)
                Button("Opnieuw proberen") { store.askKey() }
            }
        }
    }
}

// lopende timer: klant, project, de tijd in stencilcijfers en Stop
struct RunningView: View {
    @EnvironmentObject var store: WatchStore
    let r: WRunning
    @State private var ask = false

    var body: some View {
        let p = store.project(r.projectId), c = p.flatMap { store.client($0.clientId) }
        // altijd 00:00:00 (de Watch-app is open, dus ze wordt opnieuw getekend als de 10 uur voorbij zijn)
        let clock = Text(timerInterval: r.start...Date.distantFuture, countsDown: false, showsHours: true)
        ScrollView {
            VStack(spacing: 6) {
                if store.demo { Text("DEMO").font(.caption2.bold()).foregroundStyle(.secondary) }
                HStack(spacing: 6) {
                    Circle().fill(Color(rbHex: c?.color ?? "")).frame(width: 8, height: 8)
                    Text(c?.name ?? "").font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                }
                Text(p?.name ?? "Timer loopt").font(.headline).lineLimit(2).multilineTextAlignment(.center)
                (Date().timeIntervalSince(r.start) < 36000 ? Text("0") + clock : clock)
                    .font(.custom("SairaStencilOne-Regular", size: 38)).monospacedDigit()
                    .foregroundStyle(rbOrange).lineLimit(1).minimumScaleFactor(0.6)
                Button(role: .destructive) { ask = true } label: { Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity) }
                    .tint(.red).disabled(store.busy)
                if !store.error.isEmpty { Text(store.error).font(.footnote).foregroundStyle(.red) }
            }
        }
        .confirmationDialog("Timer stoppen?", isPresented: $ask) {
            Button("Stop", role: .destructive) { Task { await store.stop() } }
            Button("Annuleren", role: .cancel) {}
        }
    }
}

// geen timer: recentste projecten om meteen te starten, of eerst een klant kiezen
struct StartView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        List {
            if store.demo { Text("DEMO").font(.caption2.bold()).foregroundStyle(.secondary) }
            if !store.error.isEmpty { Text(store.error).font(.footnote).foregroundStyle(.red) }
            if !store.recent.isEmpty {
                Section("Recent") {
                    ForEach(store.recent) { p in ProjectRow(p: p, showClient: true) }
                }
            }
            Section {
                NavigationLink { ClientList() } label: { Label("Kies klant", systemImage: "person.2") }
            }
            if store.busy { HStack { Spacer(); ProgressView(); Spacer() } }
        }
        .refreshable { await store.refresh() }
    }
}

struct ClientList: View {
    @EnvironmentObject var store: WatchStore
    var body: some View {
        List(store.clients) { c in
            NavigationLink { ProjectList(c: c) } label: {
                HStack(spacing: 8) {
                    Circle().fill(Color(rbHex: c.color)).frame(width: 9, height: 9)
                    Text(c.name).lineLimit(2)
                }
            }
        }
        .navigationTitle("Klant")
    }
}

struct ProjectList: View {
    @EnvironmentObject var store: WatchStore
    let c: WClient
    var body: some View {
        let ps = store.projects(of: c)
        List {
            if ps.isEmpty { Text("Nog geen projecten").foregroundStyle(.secondary) }
            ForEach(ps) { p in ProjectRow(p: p, showClient: false) }
        }
        .navigationTitle(c.name)
    }
}

// tik = timer starten op dit project (met bevestiging), daarna terug naar het begin
struct ProjectRow: View {
    @EnvironmentObject var store: WatchStore
    let p: WProject
    let showClient: Bool
    @State private var ask = false

    var body: some View {
        Button { ask = true } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text((p.nr.isEmpty ? "" : "#\(p.nr) ") + p.name).lineLimit(2)
                if showClient, let c = store.client(p.clientId) {
                    Text(c.name).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                }
            }
        }
        .disabled(store.busy)
        .confirmationDialog("Timer starten op \(p.name)?", isPresented: $ask) {
            Button("Start") { Task { await store.start(p) } }
            Button("Annuleren", role: .cancel) {}
        }
    }
}
