// De webweergave en alles wat een browser normaal zelf doet:
// bestanden kiezen, meldingen (alert/confirm), downloads en links naar buiten.
import AppKit
import WebKit
import UniformTypeIdentifiers

final class Browser: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    static let shared = Browser()
    let webView: WKWebView
    private var downloads: [ObjectIdentifier: URL] = [:]

    override init() {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()                // gegevens, cache en offline bestanden blijven bewaard
        cfg.limitsNavigationsToAppBoundDomains = true    // nodig voor de service worker (offline openen)
        cfg.applicationNameForUserAgent = "RoadbookMac/1.0"
        cfg.preferences.isElementFullscreenEnabled = true
        webView = WKWebView(frame: .zero, configuration: cfg)
        super.init()
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsMagnification = true
        if #available(macOS 13.3, *) { webView.isInspectable = true }
        webView.pageZoom = CGFloat(UserDefaults.standard.object(forKey: "zoom") as? Double ?? 1)
        webView.load(URLRequest(url: appURL))
    }

    // bestanden van buiten de app (Dock- of menubalkicoon): doorgeven aan de webapp, die vraagt project en dag
    func dropFiles(_ urls: [URL]) {
        let items: [[String: String]] = urls.prefix(5).compactMap { u in
            guard let d = try? Data(contentsOf: u), d.count < 150_000_000 else { return nil }
            let type = (try? u.resourceValues(forKeys: [.contentTypeKey]))?.contentType?.preferredMIMEType ?? ""
            return ["name": u.lastPathComponent, "type": type, "b64": d.base64EncodedString()]
        }
        guard !items.isEmpty, let json = try? JSONSerialization.data(withJSONObject: items),
              let arg = String(data: json, encoding: .utf8) else { return }
        NSApp.activate(ignoringOtherApps: true)
        webView.window?.makeKeyAndOrderFront(nil)
        deliver("window.rbDrop ? window.rbDrop(\(arg)) : false", tries: 40)
    }
    // de app kan nog aan het opstarten zijn: blijven proberen tot de webapp klaar is
    private func deliver(_ js: String, tries: Int) {
        webView.evaluateJavaScript(js) { r, _ in
            if (r as? Bool) == true || tries <= 0 { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.deliver(js, tries: tries - 1) }
        }
    }

    func reload() {
        if webView.url == nil || webView.url?.host != appURL.host { webView.load(URLRequest(url: appURL)) }
        else { webView.reload() }
    }

    func zoom(by d: CGFloat) { zoom(to: webView.pageZoom + d) }
    func zoom(to z: CGFloat) {
        webView.pageZoom = min(2, max(0.6, z))
        UserDefaults.standard.set(Double(webView.pageZoom), forKey: "zoom")
    }

    private func isApp(_ url: URL?) -> Bool { url?.host == appURL.host }

    // MARK: navigatie

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url else { return decisionHandler(.allow) }
        if url.scheme == "blob" || url.scheme == "data" || url.scheme == "about" { return decisionHandler(.allow) }
        // links naar Dropbox, Google, Maps…: in je gewone browser of app openen
        if action.targetFrame?.isMainFrame != false && !isApp(url) {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    // de app kon niet laden (geen internet en nog niets bewaard)
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        if e.code == NSURLErrorCancelled { return }
        webView.loadHTMLString("""
        <html><body style="font:15px -apple-system;color:#333;display:flex;align-items:center;justify-content:center;height:90vh;text-align:center">
        <div><h2>Roadbook kon niet laden</h2><p>\(e.localizedDescription)</p>
        <p><a href="\(appURL.absoluteString)" style="color:#e8590c">Opnieuw proberen</a> of druk ⌘R</p></div></body></html>
        """, baseURL: nil)
    }

    // MARK: nieuwe vensters (target=_blank, window.open)

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        if url.scheme == "blob" || url.scheme == "data" {
            // offline bewaard bestand: bewaren in Downloads en meteen openen
            webView.startDownload(using: action.request) { $0.delegate = self }
        } else {
            NSWorkspace.shared.open(url)
        }
        return nil
    }

    // MARK: downloads → map Downloads, daarna openen

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        let name = suggestedFilename.isEmpty ? "bestand" : suggestedFilename
        let base = (name as NSString).deletingPathExtension, ext = (name as NSString).pathExtension
        var url = dir.appendingPathComponent(name), n = 2
        while FileManager.default.fileExists(atPath: url.path) {
            url = dir.appendingPathComponent(ext.isEmpty ? "\(base) \(n)" : "\(base) \(n).\(ext)")
            n += 1
        }
        downloads[ObjectIdentifier(download)] = url
        completionHandler(url)
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let url = downloads.removeValue(forKey: ObjectIdentifier(download)) { NSWorkspace.shared.open(url) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: ObjectIdentifier(download))
    }

    // MARK: bestanden kiezen (uploads, callsheets)

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let p = NSOpenPanel()
        p.allowsMultipleSelection = parameters.allowsMultipleSelection
        p.canChooseDirectories = parameters.allowsDirectories
        p.canChooseFiles = true
        p.begin { completionHandler($0 == .OK ? p.urls : nil) }
    }

    // MARK: alert, confirm en prompt

    private func alert(_ text: String) -> NSAlert {
        let a = NSAlert()
        a.messageText = text
        return a
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = alert(message)
        a.addButton(withTitle: "OK")
        a.runModal()
        completionHandler()
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = alert(message)
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Annuleren")
        completionHandler(a.runModal() == .alertFirstButtonReturn)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = alert(prompt)
        let f = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
        f.stringValue = defaultText ?? ""
        a.accessoryView = f
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Annuleren")
        a.window.initialFirstResponder = f
        completionHandler(a.runModal() == .alertFirstButtonReturn ? f.stringValue : nil)
    }
}
