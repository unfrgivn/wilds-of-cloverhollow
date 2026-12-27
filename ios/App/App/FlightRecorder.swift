import UIKit
import WebKit

/// Writes the test build's notes to a file the moment they arrive, so they outlive the page.
///
/// Only test builds send notes (`src/dev/flight-recorder.ts`). Until one arrives this writes
/// nothing, so production leaves no file.
final class FlightRecorder: NSObject, WKScriptMessageHandler {
    static let handlerName = "flightRecorder"
    private static let maxBytes: UInt64 = 4 * 1024 * 1024

    private let launch = UUID().uuidString
    private let clock = ISO8601DateFormatter()
    private var file: FileHandle?

    override init() {
        super.init()
        clock.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let events: [(Notification.Name, String)] = [
            (UIApplication.didReceiveMemoryWarningNotification, "memory-warning"),
            (UIApplication.didEnterBackgroundNotification, "background"),
            (UIApplication.willEnterForegroundNotification, "foreground"),
            (UIApplication.willTerminateNotification, "app-end"),
        ]
        for (name, kind) in events {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                guard let self, self.file != nil else { return }
                self.write(["kind": kind])
            }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let text = message.body as? String,
              let note = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any]
        else { return }
        if file == nil { file = Self.openFile() }
        write(note)
    }

    private func write(_ note: [String: Any]) {
        var line = note
        line["at"] = clock.string(from: Date())
        line["launch"] = launch
        guard var data = try? JSONSerialization.data(withJSONObject: line, options: [.sortedKeys]) else { return }
        data.append(0x0A)
        do {
            try file?.write(contentsOf: data)
            if let size = try file?.offset(), size > Self.maxBytes { file = Self.openFile() }
        } catch {
            NSLog("Flight recorder could not write: \(error)")
        }
    }

    /// Opens the log to append to. A full one becomes the previous log first.
    private static func openFile() -> FileHandle? {
        let files = FileManager.default
        do {
            let folder = try files.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                       appropriateFor: nil, create: true)
            let log = folder.appendingPathComponent("flight.jsonl")
            let previous = folder.appendingPathComponent("flight-previous.jsonl")
            if let size = try? files.attributesOfItem(atPath: log.path)[.size] as? UInt64, size > maxBytes {
                try? files.removeItem(at: previous)
                try files.moveItem(at: log, to: previous)
            }
            if !files.fileExists(atPath: log.path) { files.createFile(atPath: log.path, contents: nil) }
            let handle = try FileHandle(forWritingTo: log)
            try handle.seekToEnd()
            return handle
        } catch {
            NSLog("Flight recorder could not open its log: \(error)")
            return nil
        }
    }
}
