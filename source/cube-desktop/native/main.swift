import AppKit
import WebKit
import UniformTypeIdentifiers

let applicationVersion = "1.0.5"
// The app bundles its whole library, so cached resource copies and service
// workers must never override the version in the app bundle. Keep this explicit:
// local/session storage, IndexedDB, cookies and user progress are not cache data.
let bundledResourceCacheTypes: Set<String> = [
    WKWebsiteDataTypeDiskCache,
    WKWebsiteDataTypeMemoryCache,
    WKWebsiteDataTypeFetchCache,
    WKWebsiteDataTypeServiceWorkerRegistrations
]

/// The application owns the native file panels. Embedded lessons are ordinary
/// web documents and cannot invoke these privileged handlers directly.
final class StudioDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate, NSWindowDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var library: LocalLibrary!
    var pendingImport: String?
    var pendingRoute: String?
    let home = URL(string: LocalLibrary.origin + "/desktop.html")!

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let resources = Bundle.main.resourceURL else { return }
        library = LocalLibrary(root: resources.appendingPathComponent("Library", isDirectory: true))
        do { try library.start() } catch {
            NSApp.activate(ignoringOtherApps: true)
            let alert = NSAlert(); alert.messageText = "Cube Studio could not open"; alert.informativeText = error.localizedDescription
            alert.runModal(); NSApp.terminate(nil); return
        }
        makeMenus()
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.userContentController.add(self, name: "desktop")
        configuration.userContentController.addUserScript(WKUserScript(source: "window.__CUBE_DESKTOP__=true;window.DesktopNativeRuntime=Object.freeze({version:'\(applicationVersion)',bundled:true});", injectionTime: .atDocumentStart, forMainFrameOnly: false))
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self; web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 940), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Cube Studio"
        window.isReleasedWhenClosed = false
        window.minSize = NSSize(width: 1000, height: 720)
        window.backgroundColor = NSColor(calibratedRed: 0.07, green: 0.10, blue: 0.13, alpha: 1)
        window.appearance = NSAppearance(named: .darkAqua)
        window.titlebarAppearsTransparent = true
        window.contentView = web
        window.delegate = self
        window.setFrameAutosaveName("CubeStudio.Main")
        if !window.setFrameUsingName("CubeStudio.Main") { window.center() }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        // WKWebsiteDataStore.default() belongs to this app, not Safari/Chrome.
        // Complete cache removal before the first request, so an older service
        // worker cannot intercept the new shell while cleanup is still running.
        configuration.websiteDataStore.removeData(ofTypes: bundledResourceCacheTypes, modifiedSince: .distantPast) { [weak self] in
            guard let self else { return }
            self.web.load(URLRequest(url: self.home, cachePolicy: .reloadIgnoringLocalCacheData))
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { window?.makeKeyAndOrderFront(nil); return true }
    func applicationWillTerminate(_ notification: Notification) { library?.stop() }

    private func trusted(_ url: URL?) -> Bool { url?.scheme == "http" && url?.host == "127.0.0.1" && url?.port == Int(LocalLibrary.port) }
    private func shell(_ url: URL?) -> Bool { trusted(url) && url?.path == "/desktop.html" }
    private func external(_ url: URL) { if ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "") { NSWorkspace.shared.open(url) } }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if trusted(url) || url.scheme == "about" || url.scheme == "blob" {
            if navigationAction.shouldPerformDownload { decisionHandler(.download) }
            else if navigationAction.targetFrame == nil { webView.load(navigationAction.request); decisionHandler(.cancel) }
            else { decisionHandler(.allow) }
        } else { if navigationAction.navigationType == .linkActivated { external(url) }; decisionHandler(.cancel) }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) { decisionHandler(navigationResponse.canShowMIMEType ? .allow : .download) }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url { if trusted(url) { webView.load(navigationAction.request) } else { external(url) } }; return nil
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard shell(webView.url) else { return }
        if let route = pendingRoute { pendingRoute = nil; navigate(route) }
        if let text = pendingImport { pendingImport = nil; callback("onImport", text) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        let alert = NSAlert(); alert.messageText = "The lesson could not open"; alert.informativeText = error.localizedDescription
        alert.addButton(withTitle: "Return to Studio"); alert.beginSheetModal(for: window) { _ in webView.load(URLRequest(url: self.home)) }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.protocol == "http", origin.host == "127.0.0.1", origin.port == Int(LocalLibrary.port), shell(message.frameInfo.request.url), shell(web.url),
              let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        switch action {
        case "import": importBackup(nil)
        case "export":
            guard let text = body["data"] as? String, text.utf8.count <= 64_000_000,
                  let bytes = text.data(using: .utf8), (try? JSONSerialization.jsonObject(with: bytes)) != nil else { callback("onStatus", "This backup could not be saved because it is not valid JSON."); return }
            let candidate = (body["name"] as? String) ?? "cube-studio-backup.json"
            let name = URL(fileURLWithPath: candidate).lastPathComponent
            save(bytes, name: name.hasSuffix(".json") ? name : name + ".json")
        default: break
        }
    }

    @objc func importBackup(_ sender: Any?) {
        if !shell(web.url) { pendingRoute = "backups"; web.load(URLRequest(url: home)) }
        let panel = NSOpenPanel()
        panel.title = "Import Cube Progress"; panel.message = "Choose an exported cube backup. You will review it before merging."
        panel.allowedContentTypes = [.json]; panel.canChooseDirectories = false; panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let url = panel.url else { self.callback("onStatus", "Import canceled."); return }
            self.readBackup(url)
        }
    }
    private func readBackup(_ url: URL) {
        do {
            let values = try url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
            guard values.isRegularFile == true, (values.fileSize ?? Int.max) <= 64_000_000 else { throw CocoaError(.fileReadTooLarge) }
            let bytes = try Data(contentsOf: url)
            _ = try JSONSerialization.jsonObject(with: bytes)
            guard let text = String(data: bytes, encoding: .utf8) else { throw CocoaError(.fileReadInapplicableStringEncoding) }
            if shell(web.url) { callback("onImport", text) } else { pendingImport = text; web.load(URLRequest(url: home)) }
        } catch { callback("onStatus", "Could not read this JSON backup: " + error.localizedDescription) }
    }
    @objc func exportBackup(_ sender: Any?) {
        if shell(web.url) { web.evaluateJavaScript("window.DesktopApp?.exportBackup?.()") }
        else { pendingRoute = "backups"; web.load(URLRequest(url: home)) }
    }
    private func save(_ bytes: Data, name: String) {
        let panel = NSSavePanel(); panel.title = "Save Cube Progress"; panel.nameFieldStringValue = name
        panel.allowedContentTypes = [.json]; panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let url = panel.url else { self.callback("onStatus", "Backup canceled."); return }
            do { try bytes.write(to: url, options: .atomic); self.callback("onStatus", "Backup saved: " + url.lastPathComponent) }
            catch { self.callback("onStatus", "Backup could not be saved: " + error.localizedDescription) }
        }
    }
    private func callback(_ name: String, _ value: String) {
        guard shell(web.url), let encoded = try? JSONSerialization.data(withJSONObject: [value]), let json = String(data: encoded, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.DesktopNative?.\(name)?.(\(json).at(0))")
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard trusted(frame.request.url) else { completionHandler(nil); return }
        let panel = NSOpenPanel(); panel.canChooseDirectories = parameters.allowsDirectories; panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { response in completionHandler(response == .OK ? panel.urls : nil) }
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard trusted(frame.request.url) else { completionHandler(); return }
        let alert = NSAlert(); alert.messageText = "Cube Studio"; alert.informativeText = message
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard trusted(frame.request.url) else { completionHandler(false); return }
        let alert = NSAlert(); alert.messageText = "Cube Studio"; alert.informativeText = message
        alert.addButton(withTitle: "Continue"); alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { result in completionHandler(result == .alertFirstButtonReturn) }
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        guard trusted(frame.request.url) else { completionHandler(nil); return }
        let alert = NSAlert(); alert.messageText = "Cube Studio"; alert.informativeText = prompt
        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 360, height: 24)); input.stringValue = defaultText ?? ""; alert.accessoryView = input
        alert.addButton(withTitle: "Continue"); alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { result in completionHandler(result == .alertFirstButtonReturn ? input.stringValue : nil) }
        alert.window.makeFirstResponder(input)
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel(); panel.nameFieldStringValue = URL(fileURLWithPath: suggestedFilename).lastPathComponent
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.url : nil) }
    }

    @objc func go(_ sender: NSMenuItem) { navigate(sender.representedObject as? String ?? "home") }
    func navigate(_ route: String) {
        if shell(web.url) { web.evaluateJavaScript("window.DesktopApp?.navigate?.('\(route)')") }
        else { pendingRoute = route; web.load(URLRequest(url: home)) }
        window.makeKeyAndOrderFront(nil)
    }
    @objc func reload(_ sender: Any?) { web.reloadFromOrigin() }
    @objc func search(_ sender: Any?) { if shell(web.url) { web.evaluateJavaScript("window.DesktopApp?.search?.()") } }
    @objc func zoomIn(_ sender: Any?) { web.pageZoom = min(1.6, web.pageZoom + 0.1) }
    @objc func zoomOut(_ sender: Any?) { web.pageZoom = max(0.7, web.pageZoom - 0.1) }
    @objc func resetZoom(_ sender: Any?) { web.pageZoom = 1 }
    @objc func openRepository(_ sender: Any?) { external(URL(string: "https://github.com/justinsuo/speffz-pocket")!) }
    @objc func openWebsite(_ sender: Any?) { external(URL(string: "https://justinsuo.github.io/speffz-pocket/")!) }

    private func makeMenus() {
        let bar = NSMenu(); NSApp.mainMenu = bar
        func menu(_ title: String) -> NSMenu { let item = NSMenuItem(); item.title = title; let result = NSMenu(title: title); item.submenu = result; bar.addItem(item); return result }
        @discardableResult func item(_ menu: NSMenu, _ title: String, _ action: Selector, _ key: String = "", target: AnyObject? = nil) -> NSMenuItem {
            let result = NSMenuItem(title: title, action: action, keyEquivalent: key); result.target = target ?? self; menu.addItem(result); return result
        }
        let app = menu("Cube Studio")
        item(app, "About Cube Studio", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), target: NSApp)
        app.addItem(.separator()); item(app, "Hide Cube Studio", #selector(NSApplication.hide(_:)), "h", target: NSApp)
        app.addItem(.separator()); item(app, "Quit Cube Studio", #selector(NSApplication.terminate(_:)), "q", target: NSApp)
        let file = menu("File")
        item(file, "Import Progress…", #selector(importBackup(_:)), "o")
        item(file, "Export Progress…", #selector(exportBackup(_:)), "s")
        file.addItem(.separator()); item(file, "Close Window", #selector(NSWindow.performClose(_:)), "w", target: nil).target = nil
        let edit = menu("Edit")
        for (title, action, key) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] { item(edit, title, NSSelectorFromString(action), key).target = nil }
        edit.addItem(.separator()); item(edit, "Find a Lesson or Tool…", #selector(search(_:)), "f")
        let nav = menu("Go")
        for (index, entry) in [("Home", "home"), ("Learn 3-Style", "learn"), ("Practice", "practice"), ("Memo Images", "memo"), ("Progress & Backups", "backups")].enumerated() {
            item(nav, entry.0, #selector(go(_:)), String(index + 1)).representedObject = entry.1
        }
        let view = menu("View")
        item(view, "Reload Lesson", #selector(reload(_:)), "r")
        view.addItem(.separator()); item(view, "Zoom In", #selector(zoomIn(_:)), "+"); item(view, "Zoom Out", #selector(zoomOut(_:)), "-"); item(view, "Actual Size", #selector(resetZoom(_:)), "0")
        let full = item(view, "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f"); full.target = nil; full.keyEquivalentModifierMask = [.command, .control]
        let win = menu("Window"); NSApp.windowsMenu = win
        item(win, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m").target = nil
        item(win, "Zoom", #selector(NSWindow.performZoom(_:))).target = nil
        let help = menu("Help"); NSApp.helpMenu = help
        item(help, "Open Web Companion", #selector(openWebsite(_:))); item(help, "Project on GitHub", #selector(openRepository(_:)))
    }
}

func runSelfTests() throws {
    precondition(bundledResourceCacheTypes.count == 4)
    precondition(bundledResourceCacheTypes.isDisjoint(with: [WKWebsiteDataTypeLocalStorage, WKWebsiteDataTypeSessionStorage, WKWebsiteDataTypeIndexedDBDatabases, WKWebsiteDataTypeCookies]), "Resource cleanup must preserve progress storage.")
    let manager = FileManager.default
    let directory = manager.temporaryDirectory.appendingPathComponent("CubeStudioTest-" + UUID().uuidString)
    try manager.createDirectory(at: directory.appendingPathComponent("assets"), withIntermediateDirectories: true)
    defer { try? manager.removeItem(at: directory) }
    try Data("ok".utf8).write(to: directory.appendingPathComponent("desktop.html"))
    try Data("{}".utf8).write(to: directory.appendingPathComponent("assets/case.json"))
    try manager.createSymbolicLink(at: directory.appendingPathComponent("assets/link.json"), withDestinationURL: directory.appendingPathComponent("assets/case.json"))
    let server = LocalLibrary(root: directory)
    precondition(server.file(for: "/")?.lastPathComponent == "desktop.html")
    precondition(server.file(for: "/assets/case.json?v=1")?.lastPathComponent == "case.json")
    for path in ["/../desktop.html", "/%2e%2e/desktop.html", "/assets/../desktop.html", "/assets/link.json", "/missing", "//desktop.html", "/%00", "/%5cdesktop.html", "https://example.com/a", "/.git/config", "/assets/./case.json"] { precondition(server.file(for: path) == nil, "Unsafe path: " + path) }
    precondition(LocalLibrary.mime(directory.appendingPathComponent("x.js")).contains("javascript"))
    precondition(LocalLibrary.mime(directory.appendingPathComponent("x.webp")) == "image/webp")
    print("PASS native library: safe traversal, query paths, symlink denial, MIME types and progress-preserving cache types (17 checks).")
}

if CommandLine.arguments.contains("--self-test") {
    do { try runSelfTests(); exit(0) } catch { fputs("Native self-test failed: \(error)\n", stderr); exit(1) }
}
let app = NSApplication.shared
let delegate = StudioDelegate()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
