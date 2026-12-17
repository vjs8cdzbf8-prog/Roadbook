// Paneel onder het menubalkicoon: project en dag kiezen, callsheet erin slepen, uploaden.
// Projecten, dagen en het uploaden zelf komen uit de Roadbook-webapp (window.rbCs), zodat alles werkt zoals in de app.
import SwiftUI
import AppKit
import WebKit
import UniformTypeIdentifiers

struct CsProject: Identifiable, Hashable { let id: String; let label: String; let next: String; let up: Bool }
struct CsDay: Identifiable, Hashable { var id: String { d }; let d: String; let label: String; let kind: String; let name: String; let have: Bool }

final class CsModel: ObservableObject {
    @Published var projects: [CsProject] = []
    @Published var pid = ""
    @Published var days: [CsDay] = []
    @Published var day = ""
    @Published var useOther = false
    @Published var other = Date()
    @Published var staged: [URL] = []
    @Published var status = ""
    @Published var error = false
    @Published var busy = false
    @Published var loading = false
    @Published var hover = false  // bestand boven het upload-vak

    private var web: WKWebView { Browser.shared.webView }

    private func js(_ body: String, _ args: [String: Any] = [:], _ done: @escaping (Result<Any, Error>) -> Void) {
        web.callAsyncJavaScript(body, arguments: args, in: nil, in: .page) { r in DispatchQueue.main.async { done(r) } }
    }
    private func message(_ e: Error) -> String {
        let n = e as NSError
        return (n.userInfo["WKJavaScriptExceptionMessage"] as? String)?.replacingOccurrences(of: "Error: ", with: "") ?? n.localizedDescription
    }

    // bij het openen: projecten en de standaardkeuze ophalen
    func refresh(tries: Int = 20) {
        loading = true
        js("return window.rbCs ? window.rbCs.info() : null") { r in
            guard case .success(let v) = r, let o = v as? [String: Any] else {
                if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.refresh(tries: tries - 1) } }
                else { self.loading = false; self.say("Roadbook is nog aan het laden. Probeer zo opnieuw.", err: true) }
                return
            }
            self.loading = false
            if let e = o["err"] as? String { self.say(e, err: true); return }
            self.projects = (o["projects"] as? [[String: Any]] ?? []).map {
                CsProject(id: "\($0["id"] ?? "")", label: $0["label"] as? String ?? "", next: $0["next"] as? String ?? "", up: $0["up"] as? Bool ?? false)
            }
            let def = o["def"] as? String ?? ""
            if self.pid.isEmpty || !self.projects.contains(where: { $0.id == self.pid }) { self.pid = def }
            self.loadDays()
        }
    }

    func loadDays() {
        days = []; day = ""
        guard !pid.isEmpty else { return }
        let want = pid
        js("return await window.rbCs.days(pid)", ["pid": pid]) { r in
            guard want == self.pid else { return }
            switch r {
            case .success(let v):
                let L = v as? [[String: Any]] ?? []
                self.days = L.map { CsDay(d: $0["d"] as? String ?? "", label: $0["label"] as? String ?? "", kind: $0["kind"] as? String ?? "",
                                          name: $0["name"] as? String ?? "", have: $0["have"] as? Bool ?? false) }
                self.day = (L.first { $0["def"] as? Bool == true }?["d"] as? String) ?? self.days.first?.d ?? ""
                self.useOther = self.days.isEmpty
            case .failure(let e): self.say(self.message(e), err: true)
            }
        }
    }

    private var chosenDay: String {
        if !useOther { return day }
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
        return f.string(from: other)
    }

    private func say(_ t: String, err: Bool = false) { status = t; error = err }

    func upload(_ urls: [URL]) {
        guard let u = urls.first else { return }
        guard !pid.isEmpty else { staged = [u]; say("Kies eerst het project, en klik dan op Uploaden.", err: true); return }
        let d = chosenDay
        guard !d.isEmpty else { staged = [u]; say("Kies eerst de dag, en klik dan op Uploaden.", err: true); return }
        guard let data = try? Data(contentsOf: u) else { say("Dit bestand kan ik niet lezen.", err: true); return }
        if data.count > 150_000_000 { say("Dit bestand is te groot (max. 150 MB).", err: true); return }
        let type = (try? u.resourceValues(forKeys: [.contentTypeKey]))?.contentType?.preferredMIMEType ?? ""
        busy = true; staged = []; say("Bezig met uploaden: \(u.lastPathComponent)…")
        js("return await window.rbCs.upload(pid, d, f)", ["pid": pid, "d": d, "f": ["name": u.lastPathComponent, "type": type, "b64": data.base64EncodedString()]]) { r in
            self.busy = false
            switch r {
            case .success(let v): self.say("✓ " + (v as? String ?? "Geüpload")); self.loadDays()
            case .failure(let e): self.staged = [u]; self.say(self.message(e), err: true)
            }
        }
    }

    func choose() {
        let p = NSOpenPanel()
        p.allowsMultipleSelection = false
        p.canChooseDirectories = false
        NSApp.activate(ignoringOtherApps: true)
        p.begin { if $0 == .OK { self.upload(p.urls) } }
    }
}

struct CallsheetPanel: View {
    @ObservedObject var m: CsModel
    private let accent = Color(red: 0.91, green: 0.35, blue: 0.05)

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Callsheet uploaden").font(.headline)
                Spacer()
                Button("Roadbook openen") { CsMenu.shared.openMain() }.buttonStyle(.link)
            }
            if m.loading && m.projects.isEmpty { ProgressView().frame(maxWidth: .infinity) }

            Picker("Project", selection: $m.pid) {
                Text("Kies een project…").tag("")
                let up = m.projects.filter { $0.up }, rest = m.projects.filter { !$0.up }
                if !up.isEmpty { Section("Gepland") { ForEach(up) { Text($0.label + " · " + $0.next).tag($0.id) } } }
                if !rest.isEmpty { Section("Andere projecten") { ForEach(rest) { Text($0.label).tag($0.id) } } }
            }
            .onChange(of: m.pid) { _ in m.loadDays() }

            if !m.pid.isEmpty {
                Text("Voor welke dag?").font(.subheadline).bold()
                ScrollView {
                    VStack(spacing: 6) {
                        ForEach(m.days) { d in
                            let on = !m.useOther && m.day == d.d
                            Button { m.day = d.d; m.useOther = false } label: {
                                HStack(alignment: .top) {
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(d.kind).font(.caption).foregroundStyle(.secondary)
                                        Text(d.label)
                                    }
                                    Spacer()
                                    VStack(alignment: .trailing, spacing: 1) {
                                        Text(d.name).font(.caption).foregroundStyle(.secondary)
                                        if d.have { Text("vervangt de huidige").font(.caption).foregroundStyle(accent) }
                                    }
                                }
                                .padding(8).frame(maxWidth: .infinity, alignment: .leading)
                                .background(RoundedRectangle(cornerRadius: 8).fill(on ? accent.opacity(0.12) : Color.primary.opacity(0.04)))
                                .overlay(RoundedRectangle(cornerRadius: 8).stroke(on ? accent : .clear, lineWidth: 1.5))
                                .contentShape(Rectangle())
                            }.buttonStyle(.plain)
                        }
                    }
                }.frame(maxHeight: 210)
                HStack {
                    Toggle("Andere datum", isOn: $m.useOther)
                    DatePicker("", selection: $m.other, displayedComponents: .date).labelsHidden().disabled(!m.useOther)
                }
            }

            // het upload-vak
            VStack(spacing: 6) {
                Image(systemName: "arrow.up.doc").font(.title2).foregroundStyle(accent)
                Text(m.busy ? "Bezig met uploaden…" : "Sleep je callsheet hierheen").bold().foregroundStyle(accent)
                Button("Bestand kiezen…") { m.choose() }.disabled(m.busy)
            }
            .frame(maxWidth: .infinity).padding(.vertical, 16)
            .background(RoundedRectangle(cornerRadius: 10).fill(accent.opacity(m.hover ? 0.16 : 0.06)))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(accent.opacity(0.6), style: StrokeStyle(lineWidth: 1.5, dash: [6, 4])))
            .onDrop(of: [UTType.fileURL], isTargeted: $m.hover) { providers in
                guard let p = providers.first else { return false }
                _ = p.loadObject(ofClass: URL.self) { url, _ in
                    if let url = url { DispatchQueue.main.async { m.upload([url]) } }
                }
                return true
            }

            if let f = m.staged.first {
                HStack {
                    Text(f.lastPathComponent).lineLimit(1).truncationMode(.middle)
                    Spacer()
                    Button("Uploaden") { m.upload(m.staged) }.keyboardShortcut(.defaultAction).disabled(m.busy)
                }
            }
            if !m.status.isEmpty {
                Text(m.status).font(.callout).foregroundStyle(m.error ? Color.red : Color.secondary).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(14)
        .frame(width: 380)
    }
}

// het menubalkicoon met zijn paneel
final class CsMenu: NSObject {
    static let shared = CsMenu()
    let model = CsModel()
    private var item: NSStatusItem?
    private lazy var popover: NSPopover = {
        let p = NSPopover()
        p.behavior = .applicationDefined  // blijft open tot je opnieuw op het icoontje klikt
        p.contentViewController = NSHostingController(rootView: CallsheetPanel(m: model))
        return p
    }()

    func install() {
        let it = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let b = it.button {
            b.image = flightcaseIcon()
            b.toolTip = "Callsheet uploaden"
            let drop = DropView(frame: b.bounds)
            drop.autoresizingMask = [.width, .height]
            b.addSubview(drop)
        }
        item = it
    }

    func show() {
        guard let b = item?.button else { return }
        if !popover.isShown {
            model.status = ""
            popover.show(relativeTo: b.bounds, of: b, preferredEdge: .minY)
            model.refresh()
        }
        popover.contentViewController?.view.window?.makeKey()
    }
    func toggle() { popover.isShown ? popover.performClose(nil) : show() }
    // bestand op het icoontje gesleept: paneel open, bestand klaar om te uploaden
    func stage(_ urls: [URL]) { show(); model.staged = Array(urls.prefix(1)); model.status = "" }
    func openMain() {
        NSApp.activate(ignoringOtherApps: true)
        Browser.shared.webView.window?.makeKeyAndOrderFront(nil)
    }
}

// het Roadbook-logo (flightcase) als menubalkicoon: één kleur, macOS kleurt het mee met de menubalk
func flightcaseIcon(size: CGFloat = 18) -> NSImage {
    let img = NSImage(size: NSSize(width: size, height: size), flipped: false) { r in
        let k = r.width / 18
        func rr(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat) -> NSBezierPath {
            NSBezierPath(roundedRect: NSRect(x: x * k, y: y * k, width: w * k, height: h * k), xRadius: rad * k, yRadius: rad * k)
        }
        NSColor.black.set()
        rr(6.6, 13.6, 4.8, 2.2, 0.9).fill()                    // handvat
        let body = rr(1.6, 4.4, 14.8, 9.6, 2.6)                // koffer
        body.lineWidth = 1.6 * k; body.stroke()
        let line = NSBezierPath()                              // lijn over de koffer
        line.move(to: NSPoint(x: 1.6 * k, y: 10.6 * k)); line.line(to: NSPoint(x: 16.4 * k, y: 10.6 * k))
        line.lineWidth = 1.4 * k; line.stroke()
        let up = NSBezierPath()                                // pijltje
        up.move(to: NSPoint(x: 7.4 * k, y: 6.7 * k)); up.line(to: NSPoint(x: 9 * k, y: 8.2 * k)); up.line(to: NSPoint(x: 10.6 * k, y: 6.7 * k))
        up.lineWidth = 1.4 * k; up.lineCapStyle = .round; up.lineJoinStyle = .round; up.stroke()
        for x in [4.6, 13.4] {                                 // wieltjes
            NSBezierPath(ovalIn: NSRect(x: (x - 1.9) * k, y: 0.6 * k, width: 3.8 * k, height: 3.8 * k)).fill()
        }
        return true
    }
    img.isTemplate = true
    img.accessibilityDescription = "Roadbook: callsheet uploaden"
    return img
}

// vangt klikken en gesleepte bestanden op het menubalkicoon op
final class DropView: NSView {
    override init(frame: NSRect) {
        super.init(frame: frame)
        registerForDraggedTypes([.fileURL])
    }
    required init?(coder: NSCoder) { fatalError() }

    private func urls(_ info: NSDraggingInfo) -> [URL] {
        (info.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL]) ?? []
    }
    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        guard !urls(sender).isEmpty else { return [] }
        (superview as? NSButton)?.highlight(true)
        return .copy
    }
    override func draggingExited(_ sender: NSDraggingInfo?) { (superview as? NSButton)?.highlight(false) }
    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        (superview as? NSButton)?.highlight(false)
        let u = urls(sender)
        guard !u.isEmpty else { return false }
        CsMenu.shared.stage(u)
        return true
    }
    override func mouseDown(with event: NSEvent) { CsMenu.shared.toggle() }
}
