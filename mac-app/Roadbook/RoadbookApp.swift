// Roadbook voor macOS: een eigen venster rond de Roadbook-webapp.
// Alles (gegevens, offline, bestanden) komt van dezelfde app als op GitHub Pages.
import SwiftUI
import WebKit

let appURL = URL(string: "https://vjs8cdzbf8-prog.github.io/Roadbook/")!

@main
struct RoadbookApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        Window("Roadbook", id: "main") {
            WebView()
                .frame(minWidth: 900, minHeight: 600)
                .ignoresSafeArea()
        }
        .defaultSize(width: 1280, height: 860)
        .commands {
            CommandGroup(replacing: .newItem) {}  // één venster is genoeg
            CommandGroup(after: .toolbar) {
                Button("Vernieuwen") { Browser.shared.reload() }
                    .keyboardShortcut("r")
                Divider()
                Button("Groter") { Browser.shared.zoom(by: 0.1) }
                    .keyboardShortcut("+")
                Button("Kleiner") { Browser.shared.zoom(by: -0.1) }
                    .keyboardShortcut("-")
                Button("Werkelijke grootte") { Browser.shared.zoom(to: 1) }
                    .keyboardShortcut("0")
            }
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    // venster dicht = app dicht, zoals een gewone app met één venster
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // bestanden op het Dock-icoon gesleept (of "Open met Roadbook")
    func application(_ application: NSApplication, open urls: [URL]) {
        Browser.shared.dropFiles(urls.filter { $0.isFileURL })
    }

    // icoontje in de menubalk met het callsheet-paneel, en de brug met de timer-widget
    func applicationDidFinishLaunching(_ notification: Notification) { CsMenu.shared.install(); WidgetBridge.shared.install() }

    // widget: laten weten dat Roadbook dicht is
    func applicationWillTerminate(_ notification: Notification) { WidgetBridge.shared.appClosing() }
}

struct WebView: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { Browser.shared.webView }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
