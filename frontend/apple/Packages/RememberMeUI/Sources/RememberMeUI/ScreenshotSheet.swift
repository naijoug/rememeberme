#if os(macOS)
import SwiftUI
import RememberMeCore

struct ScreenshotWord: Equatable {
    let word: String
    let sentence: String

    init?(word: String, sentence: String) {
        let word = LegacyCodec.trim(word)
        let sentence = LegacyCodec.trim(sentence)
        guard word.utf16.count <= 500, LegacyCodec.isEnglishWord(word),
              !sentence.isEmpty, sentence.utf16.count <= 16_384,
              ReviewCardContent.containsWord(word, in: sentence.replacingOccurrences(of: "’", with: "'")) else { return nil }
        self.word = word
        self.sentence = sentence
    }

    static func candidates(in sentence: String) -> [String] {
        var seen = Set<String>()
        var words = [String]()
        for token in sentence.replacingOccurrences(of: "’", with: "'").split(whereSeparator: {
            !$0.isLetter && !$0.isNumber && !["'", "-", "_"].contains($0)
        }) {
            let word = String(token)
            if word.utf16.count <= 500, LegacyCodec.isEnglishWord(word), seen.insert(word.lowercased()).inserted {
                words.append(word)
                if words.count == 50 { break }
            }
        }
        return words
    }
}

// Bind the selector to the vocabulary active at the click, even across A → B → A switches.
@MainActor struct ScreenshotSession: Identifiable {
    let id: UUID
    private let owner: String

    init(model: VocabularyModel) {
        id = model.scopeID
        owner = model.activeOwner
    }

    func isCurrent(_ model: VocabularyModel) -> Bool {
        model.scopeID == id && model.activeOwner == owner &&
            model.repository != nil && (model.account == nil || model.account?.repository === model.repository)
    }

    func save(_ selection: ScreenshotWord, definition: JSONValue, notes: String, in model: VocabularyModel) async -> Bool {
        guard isCurrent(model) else { return false }
        return await model.save(word: selection.word, definition: definition, notes: notes, original: nil,
                                expectedOwner: owner, captureOrigin: CaptureDraft(text: selection.sentence))
    }
}

struct ScreenshotSheet: View {
    @ObservedObject var model: VocabularyModel
    let session: ScreenshotSession
    @Environment(\.dismiss) private var dismiss
    @State private var attempt = UUID()
    @State private var failure: ScreenshotError?
    @State private var reading = true
    @State private var sentence = ""
    @State private var word = ""
    @State private var confirmed: ScreenshotWord?

    var body: some View {
        VStack {
            if !session.isCurrent(model) {
                Text("Vocabulary changed. Start a new capture.").padding()
                    .onAppear { dismiss() }
            } else if let confirmed, let service = model.lookup {
                EntryEditor(original: nil, service: service, reviewed: (confirmed.word, { self.confirmed = nil }),
                            failureMessage: { model.error }) { _, definition, notes, _, _ in
                    await session.save(confirmed, definition: definition, notes: notes, in: model)
                }
            } else {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Add from screenshot").font(.title2)
                    if reading {
                        ProgressView("Reading text on this Mac…")
                    } else if let failure {
                        Text(verbatim: failure.localizedDescription).foregroundStyle(.secondary)
                    } else {
                        review
                    }
                    HStack {
                        Button("Cancel", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
                        Spacer()
                        if !reading {
                            Button("Select again") { attempt = UUID() }
                            if failure == nil {
                                let selection = ScreenshotWord(word: word, sentence: sentence)
                                Button("Confirm word and sentence") { confirmed = selection }
                                    .disabled(selection == nil)
                            }
                        }
                    }
                }.padding(24)
            }
        }
        .frame(width: 540)
        .task(id: attempt) {
            guard session.isCurrent(model) else { return }
            reading = true
            failure = nil
            sentence = ""; word = ""
            do {
                let text = try await ScreenshotCapture().read()
                guard !Task.isCancelled, session.isCurrent(model) else { return }
                sentence = text
                let choices = ScreenshotWord.candidates(in: text)
                if choices.count == 1 { word = choices[0] }
            } catch is CancellationError {
                if !Task.isCancelled { dismiss() }
                return
            } catch {
                guard !Task.isCancelled else { return }
                failure = error as? ScreenshotError ?? .unavailable
            }
            reading = false
        }
    }

    private var review: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Original sentence").font(.headline)
            TextField("Correct the recognized text", text: $sentence, axis: .vertical)
                .lineLimit(3...7).accessibilityIdentifier("screenshot-sentence")
            Text("Target word").font(.headline)
            HStack {
                TextField("One English word from the sentence", text: $word)
                    .accessibilityIdentifier("screenshot-word")
                let choices = ScreenshotWord.candidates(in: sentence)
                Menu("Choose word") {
                    ForEach(choices, id: \.self) { choice in
                        Button { word = choice } label: { Text(verbatim: choice) }
                    }
                }.fixedSize().disabled(choices.isEmpty)
            }
            if LegacyCodec.trim(sentence).utf16.count > 16_384 {
                Text("Shorten the text to one sentence.").foregroundStyle(.red)
            } else if ScreenshotWord(word: word, sentence: sentence) == nil {
                Text("Choose or enter a single English word that appears in the sentence.").foregroundStyle(.secondary)
            }
            Text("Check both fields before continuing. Look up may send the word online. Save adds the word to your current vocabulary. The sentence stays local and is included in complete backups.")
                .font(.caption).foregroundStyle(.secondary)
        }
    }
}
#endif
