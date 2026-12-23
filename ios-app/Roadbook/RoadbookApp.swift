// Roadbook voor iPhone en iPad: de Roadbook-webapp in een eigen app.
// Alles (gegevens, offline, bestanden) komt van dezelfde webapp als op GitHub Pages,
// dus elke aanpassing aan de webapp zit meteen ook in deze app.
// Extra: timer-widget, de lopende timer bovenaan je scherm (Live Activity) en callsheets delen naar Roadbook.
import SwiftUI
import UIKit
import WebKit

let appURL = URL(string: "https://vjs8cdzbf8-prog.github.io/Roadbook/")!

@main
struct RoadbookApp: App {
    @Environment(\.scenePhase) private var phase

    init() { TimerBridge.shared.install(); WatchBridge.shared.install() }

    var body: some Scene {
        WindowGroup {
            RootView()
                // roadbook://start, roadbook://stop, roadbook://timer (widget) en bestanden uit Mail of Bestanden
                .onOpenURL { Browser.shared.open($0) }
                .onChange(of: phase) { _, p in
                    if p == .active { TimerBridge.shared.refresh(); WatchBridge.shared.sendKey() }
                }
        }
    }
}

// bovenaan de achtergrondkleur van de app, onderaan die van de menubalk; de webapp zelf blijft binnen de veilige zone
struct RootView: View {
    var body: some View {
        ZStack {
            VStack(spacing: 0) {
                Color(uiColor: .rbBackground)
                Color(uiColor: .rbCard)
            }
            .ignoresSafeArea()
            WebView()
        }
    }
}

struct WebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { Browser.shared.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

extension UIColor {
    convenience init(rgb: UInt32) {
        self.init(red: CGFloat((rgb >> 16) & 255) / 255, green: CGFloat((rgb >> 8) & 255) / 255, blue: CGFloat(rgb & 255) / 255, alpha: 1)
    }
    // dezelfde kleuren als --bg en --card in de webapp (licht en donker)
    static let rbBackground = UIColor { $0.userInterfaceStyle == .dark ? UIColor(rgb: 0x141618) : UIColor(rgb: 0xeceef0) }
    static let rbCard = UIColor { $0.userInterfaceStyle == .dark ? UIColor(rgb: 0x1f2226) : UIColor(rgb: 0xffffff) }
}
