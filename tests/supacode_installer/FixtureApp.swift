import AppKit
import Foundation

final class FixtureDelegate: NSObject, NSApplicationDelegate {
    let directory = Bundle.main.bundleURL.deletingLastPathComponent()

    func record(_ value: String, as name: String) {
        try! value.write(to: directory.appendingPathComponent(name), atomically: true, encoding: .utf8)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        record(Bundle.main.infoDictionary!["CFBundleShortVersionString"] as! String, as: "launched")
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        let mode = (try? String(contentsOf: directory.appendingPathComponent("mode"), encoding: .utf8)) ?? "accept"
        record(mode, as: "quit-requested")
        switch mode {
        case "cancel": return .terminateCancel
        case "hold": return .terminateLater
        default: return .terminateNow
        }
    }
}

let delegate = FixtureDelegate()
let app = NSApplication.shared
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
