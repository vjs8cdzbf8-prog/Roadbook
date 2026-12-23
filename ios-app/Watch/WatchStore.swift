// De Watch praat zelf met de Roadbook-server (dezelfde Google-link als de app), met een eigen sleutel.
// Die sleutel komt één keer van de iPhone-app en staat daarna in de sleutelhanger van de Watch.
import Foundation
import Security
import WatchConnectivity

struct WClient: Identifiable, Hashable { let id, name, color: String }
struct WProject: Identifiable, Hashable { let id, clientId, name, nr: String }
struct WRunning: Hashable { let projectId: String; let start: Date }

@MainActor
final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
    @Published var linked = false
    @Published var clients: [WClient] = []
    @Published var projects: [WProject] = []
    @Published var running: WRunning?
    @Published var demo = false
    @Published var busy = false
    @Published var error = ""

    private var url = "", key = ""

    override init() {
        super.init()
        if let s = Keychain.read(), let d = s.data(using: .utf8),
           let o = try? JSONSerialization.jsonObject(with: d) as? [String: String] {
            url = o["url"] ?? ""; key = o["key"] ?? ""
        }
        linked = !url.isEmpty && !key.isEmpty
        #if DEBUG
        if let scr = UserDefaults.standard.string(forKey: "rbPreview") { preview(scr); return }
        #endif
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    func client(_ id: String) -> WClient? { clients.first { $0.id == id } }
    func project(_ id: String) -> WProject? { projects.first { $0.id == id } }
    func projects(of c: WClient) -> [WProject] { projects.filter { $0.clientId == c.id } }
    var recent: [WProject] { Array(projects.prefix(3)) }

    // MARK: server

    #if DEBUG
    // voorbeeldgegevens voor schermafbeeldingen in de simulator (-rbPreview start|clients|projects|running)
    @Published var previewScreen = ""
    private func preview(_ scr: String) {
        previewScreen = scr; linked = true
        clients = [WClient(id: "c1", name: "Bouwbedrijf Claes", color: "#e8590c"), WClient(id: "c2", name: "Studio Noord", color: "#1c7ed6"),
                   WClient(id: "c3", name: "Eventhal Gent", color: "#2f9e44"), WClient(id: "c4", name: "Theater Aalst", color: "#ae3ec9")]
        projects = [WProject(id: "p1", clientId: "c1", name: "Werfopvolging Leuven", nr: "42"), WProject(id: "p2", clientId: "c2", name: "Opnames januari", nr: "38"),
                    WProject(id: "p3", clientId: "c3", name: "Beurs opbouw", nr: "41"), WProject(id: "p4", clientId: "c1", name: "Nieuwbouw Herent", nr: "35"),
                    WProject(id: "p5", clientId: "c1", name: "Kantoren Mechelen", nr: "29")]
        if scr == "running" { running = WRunning(projectId: "p1", start: Date().addingTimeInterval(-(2 * 3600 + 15 * 60 + 7))) }
    }
    #endif

    func refresh() async {
        #if DEBUG
        if !previewScreen.isEmpty { return }
        #endif
        await call("watchData", [])
    }
    func start(_ p: WProject) async { await call("watchStart", [p.id]); tellPhone() }
    func stop() async { await call("watchStop", []); tellPhone() }

    private func call(_ fn: String, _ args: [Any]) async {
        guard linked, let u = URL(string: url) else { return }
        busy = true; defer { busy = false }
        var rq = URLRequest(url: u, timeoutInterval: 60)
        rq.httpMethod = "POST"
        rq.setValue("text/plain;charset=utf-8", forHTTPHeaderField: "Content-Type")
        rq.httpBody = try? JSONSerialization.data(withJSONObject: ["key": key, "fn": fn, "args": args])
        do {
            let (d, _) = try await URLSession.shared.data(for: rq)
            guard let o = try JSONSerialization.jsonObject(with: d) as? [String: Any] else { throw Fail("Onverwacht antwoord") }
            if (o["ok"] as? Bool) != true {
                let e = o["error"] as? String ?? "Er ging iets mis"
                if e == "unauthorized" { unlink(); throw Fail("Koppeling geweigerd: open Roadbook op je iPhone") }
                throw Fail(e)
            }
            apply(o["r"] as? [String: Any] ?? [:])
            error = ""
        } catch let f as Fail { error = f.msg }
        catch { self.error = "Geen verbinding. Probeer opnieuw." }
    }

    private func apply(_ r: [String: Any]) {
        clients = (r["clients"] as? [[String: Any]] ?? []).map {
            WClient(id: $0["id"] as? String ?? "", name: $0["name"] as? String ?? "", color: $0["color"] as? String ?? "")
        }
        projects = (r["projects"] as? [[String: Any]] ?? []).map {
            WProject(id: $0["id"] as? String ?? "", clientId: $0["clientId"] as? String ?? "", name: $0["name"] as? String ?? "", nr: $0["nr"] as? String ?? "")
        }
        if let run = r["running"] as? [String: Any], let pid = run["projectId"] as? String, let st = run["start"] as? String,
           let date = ISO8601DateFormatter.rb.date(from: st) ?? ISO8601DateFormatter().date(from: st) {
            running = WRunning(projectId: pid, start: date)
        } else { running = nil }
        demo = r["demo"] as? Bool ?? false
    }

    private func unlink() { url = ""; key = ""; linked = false; Keychain.save(nil); askKey() }

    // MARK: iPhone

    func askKey() {
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        if s.isReachable { s.sendMessage(["do": "needKey"], replyHandler: nil) } else { s.transferUserInfo(["do": "needKey"]) }
    }

    private func tellPhone() {
        let s = WCSession.default
        guard s.activationState == .activated else { return }
        if s.isReachable { s.sendMessage(["do": "changed"], replyHandler: nil) } else { s.transferUserInfo(["do": "changed"]) }
    }

    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        let ctx = session.receivedApplicationContext
        Task { @MainActor in
            if !ctx.isEmpty { self.take(ctx) }
            if !self.linked { self.askKey() }
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext ctx: [String: Any]) {
        Task { @MainActor in self.take(ctx) }
    }

    private func take(_ ctx: [String: Any]) {
        guard let u = ctx["url"] as? String, let k = ctx["key"] as? String, !u.isEmpty, !k.isEmpty, k != key else { return }
        url = u; key = k; linked = true
        if let d = try? JSONSerialization.data(withJSONObject: ["url": u, "key": k]) { Keychain.save(String(decoding: d, as: UTF8.self)) }
        Task { await refresh() }
    }
}

struct Fail: Error { let msg: String; init(_ m: String) { msg = m } }

extension ISO8601DateFormatter {
    static let rb: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f
    }()
}

// sleutel veilig bewaren in de sleutelhanger van de Watch
enum Keychain {
    private static let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                           kSecAttrService as String: "be.pointsource.roadbook",
                                           kSecAttrAccount as String: "watch"]
    static func read() -> String? {
        var a = q; a[kSecReturnData as String] = true; a[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(a as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    static func save(_ s: String?) {
        SecItemDelete(q as CFDictionary)
        guard let s else { return }
        var a = q; a[kSecValueData as String] = Data(s.utf8); a[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(a as CFDictionary, nil)
    }
}
