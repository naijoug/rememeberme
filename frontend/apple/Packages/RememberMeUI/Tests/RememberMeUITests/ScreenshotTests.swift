#if os(macOS)
import AppKit
import Testing
import RememberMeCore
@testable import RememberMeUI

private actor ScreenshotTransport: LookupTransport {
    private(set) var requests = [URL]()
    func fetch(_ url: URL) async throws -> LookupHTTPResponse {
        requests.append(url)
        return LookupHTTPResponse(status: 404, data: Data())
    }
}

// Render text into a bitmap without a window, pasteboard or screen permission.
@MainActor private func fixture(_ text: String) throws -> Data {
    let bitmap = try #require(NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 960, pixelsHigh: 150,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0))
    let context = try #require(NSGraphicsContext(bitmapImageRep: bitmap))
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    NSGraphicsContext.current = context
    NSColor.white.setFill()
    NSRect(origin: .zero, size: bitmap.size).fill()
    (text as NSString).draw(at: NSPoint(x: 30, y: 40), withAttributes: [
        .font: NSFont.systemFont(ofSize: 52), .foregroundColor: NSColor.black
    ])
    return try #require(bitmap.representation(using: .png, properties: [:]))
}

@Test @MainActor func screenshotVisionReadsSyntheticImageAndRemovesPrivateFile() async throws {
    let png = try fixture("Please charge the battery.")
    var directory: URL?
    let capture = ScreenshotCapture(hasAccess: { true }) { url in
        directory = url.deletingLastPathComponent()
        let attributes = try FileManager.default.attributesOfItem(atPath: url.deletingLastPathComponent().path)
        #expect(attributes[.posixPermissions] as? Int == 0o700)
        try png.write(to: url)
    }
    let text = try await capture.read()
    #expect(ScreenshotWord.candidates(in: text).map { $0.lowercased() }.contains("battery"))
    let folder = try #require(directory)
    #expect(!FileManager.default.fileExists(atPath: folder.path))
}

@Test @MainActor func screenshotFailureOrCancellationDoesNotLeaveImages() async throws {
    let denied = ScreenshotCapture(hasAccess: { false }) { _ in Issue.record("Started selector without permission") }
    await #expect(throws: ScreenshotError.permission) { try await denied.read() }

    var directories = [URL]()
    let cancelled = ScreenshotCapture(hasAccess: { true }) { url in
        directories.append(url.deletingLastPathComponent())
        try Data("incomplete".utf8).write(to: url)
        throw CancellationError()
    }
    await #expect(throws: CancellationError.self) { try await cancelled.read() }
    let noFile = ScreenshotCapture(hasAccess: { true }) { url in directories.append(url.deletingLastPathComponent()) }
    await #expect(throws: CancellationError.self) { try await noFile.read() }
    let blank = try fixture("")
    let empty = ScreenshotCapture(hasAccess: { true }) { url in
        directories.append(url.deletingLastPathComponent())
        try blank.write(to: url)
    }
    await #expect(throws: ScreenshotError.empty) { try await empty.read() }
    let stale = ScreenshotCapture(hasAccess: { true }) { url in
        directories.append(url.deletingLastPathComponent())
        try blank.write(to: url)
        withUnsafeCurrentTask { $0?.cancel() }
    }
    let task = Task { try await stale.read() }
    await #expect(throws: CancellationError.self) { try await task.value }
    #expect(directories.count == 4)
    #expect(Set(directories).count == 4)
    #expect(directories.allSatisfy { !FileManager.default.fileExists(atPath: $0.path) })
}

@Test func screenshotValidatesEditedWordAndSentenceTogether() throws {
    let sentence = " They can’t re-enter the bank. Bank fees apply. "
    #expect(ScreenshotWord.candidates(in: sentence) == ["They", "can't", "re-enter", "the", "bank", "fees", "apply"])
    let choice = try #require(ScreenshotWord(word: " CAN'T ", sentence: sentence))
    #expect(choice.word == "CAN'T")
    #expect(choice.sentence == LegacyCodec.trim(sentence))
    for invalid in ["", "a bank", "bank.", "an", "the1", "银行", "enter", "absent"] {
        #expect(ScreenshotWord(word: invalid, sentence: sentence) == nil)
    }
    #expect(ScreenshotWord(word: "bank", sentence: "  ") == nil)
    #expect(ScreenshotWord(word: "bank", sentence: "bank " + String(repeating: "x", count: 16_384)) == nil)
}

@Test @MainActor func screenshotUsesConfirmedWordOnlyAndSavesLocalSourceInOriginalScope() async throws {
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let identity = ConnectedIdentity(origin: "https://example.test", userId: "fixture", deviceId: "mac")
    let store = try LocalRepository(url: folder.appendingPathComponent("account.sqlite"), owner: SyncConfiguration.owner(for: identity))
    let other = try LocalRepository(url: folder.appendingPathComponent("device.sqlite"))
    try await store.configureSync(identity: identity, enabled: true, privacy: SyncPrivacy(context: true, urls: true))
    try await store.initializeSyncEpoch(JSONDecoder().decode(APIAccountIdentity.self, from: Data(
        #"{"userId":"fixture","deviceId":"mac","epoch":"test","timezone":"UTC","syncContext":true,"syncURLs":true}"#.utf8)))
    try await store.applySyncPage(JSONDecoder().decode(SyncCheckpointPage.self, from: Data(
        #"{"epoch":"test","boundary":0,"nextCursor":0,"hasMore":false,"changes":[]}"#.utf8)), snapshot: true)
    let transport = ScreenshotTransport()
    let service = LookupService(dictionaryDirectory: nil, transport: transport)
    let model = VocabularyModel(repository: store, lookup: service)
    let session = ScreenshotSession(model: model)
    let choice = try #require(ScreenshotWord(word: "Battery", sentence: "A corrected battery sentence."))
    let draft = EntryDraft(original: nil, service: service, confirmedWord: choice.word)
    #expect(await transport.requests.isEmpty)
    #expect(try await store.entries().isEmpty)
    draft.lookup()
    while draft.englishLoading || draft.chineseLoading { await Task.yield() }
    let urls = await transport.requests.map(\.absoluteString)
    #expect(!urls.isEmpty && urls.allSatisfy { $0.contains("battery") && !$0.contains("corrected") })
    #expect(try await store.pendingOperations().isEmpty)
    draft.manualMeaning = "Synthetic meaning"
    #expect(await session.save(choice, definition: draft.definition(), notes: "note", in: model))
    let entry = try #require(model.detail)
    #expect(entry.word == "Battery" && entry.kind == .word && entry.notes == "note")
    #expect(entry.captureOrigin?.text == choice.sentence && entry.captureOrigin?.sourceURL == nil)
    #expect(entry.count == nil && model.recordCount == 0)
    #expect(try await store.captureDrafts().isEmpty)
    #expect(try await store.backup().entries.first?.captureOrigin == entry.captureOrigin)
    let wire = try #require(try await store.nextSyncWire())
    let body = String(decoding: wire.body, as: UTF8.self)
    #expect(body.contains("Battery") && !body.contains("captureOrigin") && !body.contains("corrected"))
    #expect(!(await session.save(choice, definition: draft.definition(), notes: "", in: model)))
    #expect(try await store.pendingOperations().count == 1)
    let second = try #require(ScreenshotWord(word: "cell", sentence: "A new cell."))
    await model.useRepository(other)
    #expect(!(await session.save(second, definition: draft.definition(), notes: "", in: model)))
    #expect(try await other.entries().isEmpty)
    await model.useRepository(store)
    #expect(!(await session.save(second, definition: draft.definition(), notes: "", in: model)))
    #expect(try await store.entries().count == 1)
    try await other.close()
    try await store.close()
}
#endif
