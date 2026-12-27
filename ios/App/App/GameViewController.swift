import UIKit
import Capacitor

/// Keeps the system out of a game played with both thumbs at the screen's edges.
///
/// iPadOS 27 ignores `UIRequiresFullScreen`, so the landscape lock is asked for here as well.
class GameViewController: CAPBridgeViewController {
    @available(iOS 26.0, *)
    override var prefersInterfaceOrientationLocked: Bool { true }

    /// The stick and song buttons sit where a swipe would go home or open Control Center.
    /// The first swipe there belongs to the game; a second one reaches the system.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
}
