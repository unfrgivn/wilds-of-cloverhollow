import UIKit
import WebKit
import Capacitor

/// Keeps the system out of a game played with both thumbs at the screen's edges.
///
/// iPadOS 27 ignores `UIRequiresFullScreen`, so the landscape lock is asked for here as well.
class GameViewController: CAPBridgeViewController {
    private var pageLoading: NSKeyValueObservation?

    /// Keeps the launch picture up until the page has loaded its own copy of it, or failed to.
    override func capacitorDidLoad() {
        guard let webView else { return }
        webView.configuration.userContentController.add(FlightRecorder(), name: FlightRecorder.handlerName)
        webView.configuration.userContentController.add(ThermalReporter(webView), name: ThermalReporter.handlerName)
        let launch = UIImageView(image: UIImage(named: "Splash"))
        launch.contentMode = .scaleAspectFill
        launch.frame = webView.bounds
        launch.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.addSubview(launch)
        pageLoading = webView.observe(\.isLoading, options: [.old, .new]) { [weak self] page, change in
            guard change.oldValue == true, change.newValue == false else { return }
            self?.pageLoading = nil
            // Loaded is not drawn yet: the second frame from now is. An error uncovers the page too.
            let drawn = "await document.fonts.ready; await new Promise(done => " +
                "requestAnimationFrame(() => requestAnimationFrame(done)))"
            page.callAsyncJavaScript(drawn, arguments: [:], in: nil, in: .page) { _ in
                UIView.animate(withDuration: 0.15, animations: { launch.alpha = 0 },
                               completion: { _ in launch.removeFromSuperview() })
            }
        }
    }

    @available(iOS 26.0, *)
    override var prefersInterfaceOrientationLocked: Bool { true }

    /// The stick and song buttons sit where a swipe would go home or open Control Center.
    /// The first swipe there belongs to the game; a second one reaches the system.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
}

/// Tells the page how warm the phone is, so the game can ease off (`src/view3d/surface.ts`).
///
/// The page asks once it is listening, so a reload hears it too, and every change follows.
final class ThermalReporter: NSObject, WKScriptMessageHandler {
    static let handlerName = "thermalState"
    private weak var webView: WKWebView?

    init(_ webView: WKWebView) {
        self.webView = webView
        super.init()
        // Changes are only posted once the state has been read.
        _ = ProcessInfo.processInfo.thermalState
        NotificationCenter.default.addObserver(
            forName: ProcessInfo.thermalStateDidChangeNotification, object: nil, queue: .main
        ) { [weak self] _ in self?.tell() }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        tell()
    }

    private func tell() {
        let state: String
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: state = "nominal"
        case .fair: state = "fair"
        case .serious: state = "serious"
        case .critical: state = "critical"
        @unknown default: return
        }
        webView?.evaluateJavaScript("dispatchEvent(new CustomEvent('thermalstate', { detail: '\(state)' }))")
    }
}
