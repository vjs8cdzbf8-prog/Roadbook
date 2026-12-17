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
    private var statusItem: NSStatusItem?

    // venster dicht = app dicht, zoals een gewone app met één venster
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // bestanden op het Dock-icoon gesleept (of "Open met Roadbook")
    func application(_ application: NSApplication, open urls: [URL]) {
        Browser.shared.dropFiles(urls.filter { $0.isFileURL })
    }

    // icoontje in de menubalk: klik = Roadbook naar voren, bestand erop slepen = callsheet uploaden
    func applicationDidFinishLaunching(_ notification: Notification) {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let b = item.button {
            let img = NSImage(systemSymbolName: "doc.badge.arrow.up", accessibilityDescription: "Roadbook: callsheet uploaden")
            img?.isTemplate = true
            b.image = img
            b.toolTip = "Sleep een callsheet hierheen om ze te uploaden"
            let drop = DropView(frame: b.bounds)
            drop.autoresizingMask = [.width, .height]
            b.addSubview(drop)
        }
        statusItem = item
    }
}

// vangt bestanden op die naar het menubalkicoon gesleept worden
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
        Browser.shared.dropFiles(u)
        return true
    }
    override func mouseDown(with event: NSEvent) {
        NSApp.activate(ignoringOtherApps: true)
        Browser.shared.webView.window?.makeKeyAndOrderFront(nil)
    }
}

struct WebView: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { Browser.shared.webView }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
