#if os(macOS)
import AppKit
import Vision

enum ScreenshotError: LocalizedError, Equatable {
    case permission, unavailable, unreadable, empty, cleanup

    var errorDescription: String? {
        switch self {
        case .permission:
            "Allow RememberMe to record the screen in System Settings → Privacy & Security → Screen & System Audio Recording. You may need to quit and reopen RememberMe."
        case .unavailable:
            "Couldn’t select a region. Check Screen Recording access or use Add word."
        case .unreadable:
            "Couldn’t read the screenshot. Try a smaller, clearer region."
        case .empty:
            "No text found. Try enlarging the text and selecting one sentence."
        case .cleanup:
            "Couldn’t remove the temporary screenshot. Capture stopped."
        }
    }
}

struct ScreenshotCapture {
    var hasAccess: @MainActor () -> Bool = {
        CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess()
    }
    var select: @MainActor (URL) async throws -> Void = selectRegion

    @MainActor func read() async throws -> String {
        try Task.checkCancellation()
        guard hasAccess() else { throw ScreenshotError.permission }
        let fileManager = FileManager.default
        let directory = fileManager.temporaryDirectory.appendingPathComponent("RememberMe-\(UUID())", isDirectory: true)
        try fileManager.createDirectory(at: directory, withIntermediateDirectories: false,
                                        attributes: [.posixPermissions: 0o700])
        let file = directory.appendingPathComponent("selection.png")
        // Wait for the selector to exit before removing its output, including on cancellation.
        let result: Result<Data, Error>
        do {
            try await select(file)
            try Task.checkCancellation()
            guard fileManager.fileExists(atPath: file.path) else { throw CancellationError() }
            result = .success(try Data(contentsOf: file))
        } catch {
            result = .failure(error)
        }
        do { try fileManager.removeItem(at: directory) }
        catch { throw ScreenshotError.cleanup }
        try Task.checkCancellation()
        return try await Self.recognize(result.get())
    }

    // AppKit hiding affects every window. Keep a single selector across all scenes.
    @MainActor private static var selecting = false

    @MainActor private static func selectRegion(_ file: URL) async throws {
        guard !selecting else { throw ScreenshotError.unavailable }
        selecting = true
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        process.arguments = ["-i", "-s", "-x", "-t", "png", file.path]
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        NSApp.hide(nil)
        defer {
            selecting = false
            if NSApp.isHidden {
                NSApp.unhideWithoutActivation()
                if !Task.isCancelled { NSApp.activate() }
            }
        }
        // Let the previous application become visible before the system crosshair appears.
        try await Task.sleep(for: .milliseconds(200))
        let status: Int32 = try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { continuation in
                process.terminationHandler = { continuation.resume(returning: $0.terminationStatus) }
                do {
                    try Task.checkCancellation()
                    try process.run()
                } catch {
                    process.terminationHandler = nil
                    continuation.resume(throwing: error)
                }
            }
        } onCancel: {
            Task { @MainActor in
                if process.isRunning { process.terminate() }
            }
        }
        try Task.checkCancellation()
        guard CGPreflightScreenCaptureAccess() else { throw ScreenshotError.permission }
        if status == 1 && !FileManager.default.fileExists(atPath: file.path) { throw CancellationError() }
        guard status == 0 else { throw ScreenshotError.unavailable }
    }

    // Off the main actor. No screenshot URL, clipboard access or network provider reaches Vision.
    private static func recognize(_ data: Data) async throws -> String {
        try Task.checkCancellation()
        let request = VNRecognizeTextRequest()
        // Favor interactive latency for short selections. Users can correct both fields.
        request.recognitionLevel = .fast
        request.recognitionLanguages = ["en-US"]
        do { try VNImageRequestHandler(data: data).perform([request]) }
        catch { throw ScreenshotError.unreadable }
        try Task.checkCancellation()
        let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
            .joined(separator: " ").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { throw ScreenshotError.empty }
        return text
    }
}
#endif
