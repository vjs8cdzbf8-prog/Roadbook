// De webweergave en alles wat een browser normaal zelf doet:
// meldingen (alert/confirm/prompt), downloads tonen en delen, links naar buiten, en bestanden van andere apps.
import AuthenticationServices
import QuickLook
import UIKit
import WebKit

final class Browser: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler,
                     ASWebAuthenticationPresentationContextProviding {
    static let shared = Browser()
    let webView: WKWebView
    private var downloads: [ObjectIdentifier: URL] = [:]
    private let preview = FilePreview()
    private var authSession: ASWebAuthenticationSession?

    override init() {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()                // gegevens, cache en offline bestanden blijven bewaard
        cfg.limitsNavigationsToAppBoundDomains = true    // nodig voor de service worker (offline openen)
        cfg.applicationNameForUserAgent = "RoadbookiOS/1.0"
        cfg.allowsInlineMediaPlayback = true
        cfg.dataDetectorTypes = []
        webView = WKWebView(frame: .zero, configuration: cfg)
        super.init()
        webView.configuration.userContentController.add(self, name: "rbAuth")   // inloggen met Google (zie hieronder)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        webView.load(URLRequest(url: appURL))
    }

    // MARK: links naar de app (widget, Live Activity) en bestanden van andere apps

    func open(_ url: URL) {
        if url.isFileURL { return dropFiles([url]) }
        guard url.scheme == "roadbook" else { return }
        if url.host == "auth" { return finishAuth("#" + (url.fragment ?? "")) }
        // onkost toevoegen of dagschema tonen (knoppen in de Dynamic Island en op het vergrendelscherm)
        if let w = url.host, w == "onkost" || w == "schema" { return deliver("window.rbGo ? window.rbGo('\(w)') : false", tries: 40) }
        TimerBridge.shared.command(url.host ?? "timer")
    }

    // MARK: inloggen met Google
    // Google laat niet toe dat je aanmeldt in een webweergave in een app. Daarom opent de app het aanmelden
    // in het veilige aanmeldvenster van iOS (zoals Safari) en geeft het antwoord daarna terug aan Roadbook.

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "rbAuth", let s = message.body as? String, let url = URL(string: s),
              url.scheme == "https", url.host == "accounts.google.com" else { return }
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "roadbook") { [weak self] cb, error in
            DispatchQueue.main.async {
                self?.authSession = nil
                if let f = cb?.fragment { self?.finishAuth("#" + f) }
                else { self?.finishAuth("#error=access_denied") }
            }
        }
        session.presentationContextProvider = self
        authSession = session
        session.start()
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        webView.window ?? ASPresentationAnchor()
    }

    private func finishAuth(_ hash: String, tries: Int = 40) {
        webView.callAsyncJavaScript("return window.rbAuthDone ? window.rbAuthDone(h) : false", arguments: ["h": hash], in: nil, in: .page) { r in
            if case .success(let v) = r, v as? Bool == true { return }
            if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.finishAuth(hash, tries: tries - 1) } }
        }
    }

    // bestand gedeeld vanuit Mail, Bestanden…: doorgeven aan de webapp, die vraagt naar project en dag
    func dropFiles(_ urls: [URL]) {
        let items: [[String: String]] = urls.prefix(5).compactMap { u in
            let scoped = u.startAccessingSecurityScopedResource()
            defer { if scoped { u.stopAccessingSecurityScopedResource() } }
            guard let d = try? Data(contentsOf: u), d.count < 150_000_000 else { return nil }
            let type = (try? u.resourceValues(forKeys: [.contentTypeKey]))?.contentType?.preferredMIMEType ?? ""
            return ["name": u.lastPathComponent, "type": type, "b64": d.base64EncodedString()]
        }
        guard !items.isEmpty, let json = try? JSONSerialization.data(withJSONObject: items),
              let arg = String(data: json, encoding: .utf8) else { return }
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

    private func isApp(_ url: URL?) -> Bool { url?.host == appURL.host }

    // bovenste scherm, om meldingen en voorbeelden op te tonen
    static var top: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
        var vc = scene?.keyWindow?.rootViewController ?? scene?.windows.first?.rootViewController
        while let p = vc?.presentedViewController { vc = p }
        return vc
    }

    // MARK: navigatie

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = action.request.url else { return decisionHandler(.allow) }
        if ["blob", "data", "about"].contains(url.scheme ?? "") { return decisionHandler(.allow) }
        // links naar Dropbox, Google, Kaarten, mail, telefoon…: in de juiste app of in Safari openen
        if action.targetFrame?.isMainFrame != false && !isApp(url) {
            UIApplication.shared.open(url)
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

    // iOS kan de webweergave stilleggen als de app lang op de achtergrond stond: dan opnieuw laden
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reload() }

    // de app kon niet laden (geen internet en nog niets bewaard)
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        if e.code == NSURLErrorCancelled { return }
        webView.loadHTMLString("""
        <html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
        <body style="font:17px -apple-system;color:#888;display:flex;align-items:center;justify-content:center;height:90vh;text-align:center;padding:20px">
        <div><h2>Roadbook kon niet laden</h2><p>\(e.localizedDescription)</p>
        <p><a href="\(appURL.absoluteString)" style="color:#e8590c">Opnieuw proberen</a></p></div></body></html>
        """, baseURL: nil)
    }

    // MARK: nieuwe vensters (target=_blank, window.open)

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        if url.scheme == "blob" || url.scheme == "data" {
            // offline bewaard bestand: bewaren en tonen
            webView.startDownload(using: action.request) { $0.delegate = self }
        } else {
            UIApplication.shared.open(url)
        }
        return nil
    }

    // MARK: downloads → tonen in een voorbeeld, met de deelknop (bewaren in Bestanden, AirDrop…)

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(suggestedFilename.isEmpty ? "bestand" : suggestedFilename)
        downloads[ObjectIdentifier(download)] = url
        completionHandler(url)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        DispatchQueue.main.async { self.preview.show(url) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: ObjectIdentifier(download))
    }

    // MARK: alert, confirm en prompt

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard let top = Self.top else { return completionHandler() }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        top.present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard let top = Self.top else { return completionHandler(false) }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Annuleren", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        top.present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        guard let top = Self.top else { return completionHandler(nil) }
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Annuleren", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text ?? "") })
        top.present(a, animated: true)
    }
}

// voorbeeld van een gedownload bestand (pdf, foto…), met de deelknop van iOS
final class FilePreview: NSObject, QLPreviewControllerDataSource {
    private var url: URL?

    func show(_ url: URL) {
        self.url = url
        let q = QLPreviewController()
        q.dataSource = self
        Browser.top?.present(q, animated: true)
    }

    func numberOfPreviewItems(in controller: QLPreviewController) -> Int { url == nil ? 0 : 1 }
    func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
        (url ?? URL(fileURLWithPath: "/")) as NSURL
    }
}
