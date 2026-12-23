// Brug met de Apple Watch.
// - De Watch-app praat zelf met de server, met een eigen sleutel. Die sleutel vraagt de iPhone-app één keer
//   aan Roadbook (window.rbWatchKey) en stuurt ze naar de Watch.
// - Start of stopt de Watch de timer, dan laat ze dat weten: de iPhone haalt de gegevens opnieuw op
//   en werkt de Live Activity bij.
import Foundation
import WatchConnectivity
import WebKit

final class WatchBridge: NSObject, WCSessionDelegate {
    static let shared = WatchBridge()
    private var web: WKWebView { Browser.shared.webView }
    private let sentKey = "watchKeySent"

    func install() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    // sleutel naar de Watch sturen: de eerste keer vanzelf, of als de Watch erom vraagt
    func sendKey(force: Bool = false, tries: Int = 40) {
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        if !force && UserDefaults.standard.bool(forKey: sentKey) { return }
        web.callAsyncJavaScript("return window.rbWatchKey ? await window.rbWatchKey() : 'wait'", arguments: [:], in: nil, in: .page) { r in
            switch r {
            case .success(let v as [String: Any]):
                guard let url = v["url"] as? String, let key = v["key"] as? String else { return }
                try? s.updateApplicationContext(["url": url, "key": key, "at": Date().timeIntervalSince1970])
                UserDefaults.standard.set(true, forKey: self.sentKey)
            case .success(let v as String) where v == "wait":
                // Roadbook is nog aan het laden
                if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.sendKey(force: force, tries: tries - 1) } }
            default:
                break  // niet gekoppeld of geen internet: later opnieuw (bij het volgende openen)
            }
        }
    }

    // MARK: WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.sendKey() }
    }

    func sessionWatchStateDidChange(_ session: WCSession) {
        DispatchQueue.main.async { self.sendKey() }
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        handle(message)
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        handle(message)
        replyHandler(["ok": true])
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        handle(userInfo)
    }

    private func handle(_ m: [String: Any]) {
        DispatchQueue.main.async {
            switch m["do"] as? String {
            case "needKey": self.sendKey(force: true)
            case "changed": TimerBridge.shared.reload()
            default: break
            }
        }
    }

    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
}
