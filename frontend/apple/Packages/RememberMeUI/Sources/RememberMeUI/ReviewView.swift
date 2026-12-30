import SwiftUI
import RememberMeCore

struct ReviewSessionSummary {
    var forgot = 0
    var fuzzy = 0
    var remembered = 0
    var total: Int { forgot + fuzzy + remembered }

    mutating func record(_ result: ReviewResult) {
        switch result {
        case .forgot: forgot += 1
        case .fuzzy: fuzzy += 1
        case .remembered: remembered += 1
        }
    }
}

struct ReviewAnswerReceipt {
    let word: String
    let dueAt: Date
}

@MainActor final class ReviewModel: ObservableObject {
    @Published private(set) var queue: [VocabularyEntry] = []
    @Published private(set) var remainingNew = 20
    @Published private(set) var dueCount = 0
    @Published private(set) var revealed = false
    @Published private(set) var busy = false
    @Published private(set) var loading = false
    @Published private(set) var loaded = false
    @Published private(set) var summary = ReviewSessionSummary()
    @Published private(set) var lastAnswer: ReviewAnswerReceipt?
    @Published private(set) var error: String?
    @Published private(set) var card: ReviewCardContent?
    @Published private(set) var historyError: String?
    @Published private(set) var retry: [VocabularyEntry] = []
    @Published private(set) var examples: [ReviewCardContent] = []
    let repository: LocalRepository
    private var loadID = UUID()
    private let historyLoader: @Sendable (String) async throws -> [Encounter]

    init(repository: LocalRepository, historyLoader: (@Sendable (String) async throws -> [Encounter])? = nil) {
        self.repository = repository
        self.historyLoader = historyLoader ?? { id in
            guard let entry = try await repository.entry(id, includeHistory: false) else { return [] }
            return try await repository.studyHistory(entry)
        }
    }

    func stop() { loadID = UUID(); loading = false; revealed = false; card = nil; historyError = nil }

    func load() async {
        let id = UUID(); loadID = id
        loading = true
        defer { if loadID == id { loading = false } }
        do {
            let result = try await repository.reviewQueue()
            guard loadID == id, !Task.isCancelled else { return }
            var nextCard: ReviewCardContent?
            var nextHistoryError: String?
            var nextExamples: [ReviewCardContent] = []
            if let entry = result.entries.first {
                do {
                    let history = try await historyLoader(entry.id)
                    nextExamples = history.prefix(20).map { ReviewCardContent(entry: entry, history: [$0]) }.filter { $0.context != nil }
                    nextCard = nextExamples.first ?? ReviewCardContent(entry: entry, history: [])
                }
                catch {
                    nextCard = ReviewCardContent(entry: entry, history: [])
                    nextHistoryError = "Could not load the original sentence. You can continue with this word or retry."
                }
            }
            guard loadID == id, !Task.isCancelled else { return }
            let previous = queue.first
            queue = result.entries
            remainingNew = result.remainingNewAllowance; dueCount = result.dueCount
            // Another window or sync can change this card without changing its ID.
            if previous != queue.first || card != nextCard { revealed = false }
            examples = nextExamples; card = nextCard; historyError = nextHistoryError
            loaded = true; error = nil
        } catch {
            guard loadID == id, !Task.isCancelled else { return }
            queue = []; card = nil; historyError = nil; revealed = false; loaded = false
            self.error = error.localizedDescription
        }
    }

    func changeSentence() {
        guard examples.count > 1, let card, let index = examples.firstIndex(of: card), !busy, !loading else { return }
        self.card = examples[(index + 1) % examples.count]
        revealed = false
    }

    func reveal() {
        guard loaded, !loading, !busy, !queue.isEmpty else { return }
        revealed = true
    }

    func answer(_ result: ReviewResult) async {
        guard revealed, loaded, !loading, !busy, let entry = queue.first else { return }
        busy = true; defer { busy = false }
        do {
            let saved = try await repository.answerReview(entry.id, result: result, expectedReviewVersion: entry.effectiveReviewVersion)
            summary.record(result)
            if result != .remembered {
                var item = entry
                let alternate = examples.first { $0 != card } ?? card
                if let alternate {
                    item.definition = alternate.definition
                    if let context = alternate.context {
                        item.history = [Encounter(timestamp: 0, context: context, url: "", definition: alternate.definition)]
                    }
                }
                retry.append(item)
            }
            if let state = saved.review {
                lastAnswer = ReviewAnswerReceipt(word: saved.word, dueAt: Date(timeIntervalSince1970: state.dueAtMs / 1000))
            }
            revealed = false
            await load()
        } catch {
            let message = error.localizedDescription
            revealed = false
            await load()
            self.error = message
        }
    }
}

struct ReviewView: View {
    @StateObject private var model: ReviewModel
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @State private var cloze = true
    @State private var hint = false
    @State private var retryIndex: Int?
    @State private var retryRevealed = false
    @State private var recalled = 0
    @EnvironmentObject private var voice: ReaderVoice
    private var paper: Paper { Paper(scheme: colorScheme) }
    init(repository: LocalRepository) { _model = StateObject(wrappedValue: ReviewModel(repository: repository)) }

    @ViewBuilder private var answerButtons: some View {
        Button("忘了") { grade(.forgot) }.keyboardShortcut("1", modifiers: []).accessibilityIdentifier("Forgot")
        Button("模糊") { grade(.fuzzy) }.keyboardShortcut("2", modifiers: []).accessibilityIdentifier("Fuzzy")
        Button("记得") { grade(.remembered) }.keyboardShortcut("3", modifiers: [])
            .buttonStyle(InkButton()).accessibilityIdentifier("Remembered")
    }
    private func grade(_ grade: ReviewResult) {
        hint = false; voice.stop()
        Task { await model.answer(grade) }
    }

    @ViewBuilder private func question(_ entry: VocabularyEntry, sentence: String?, revealed: Bool) -> some View {
        let masked = sentence.flatMap { ReviewCardContent.cloze(entry.word, in: $0) }
        if cloze, let sentence, let masked {
            if revealed {
                Text(highlighted(sentence, word: entry.word, paper: paper)).font(.title2).lineSpacing(6)
                    .textSelection(.enabled)
            } else {
                Text(verbatim: masked).font(.title2).lineSpacing(6)
                if hint { Text(verbatim: String(entry.word.prefix(1)) + "…").font(.code(21)) }
                else { Button("提示首字母", systemImage: "lightbulb") { hint = true }.buttonStyle(.plain) }
            }
        } else if let sentence {
            Text(verbatim: sentence).font(.body).textSelection(.enabled)
        } else { Text("没有原句，先回想单词的意思。").foregroundStyle(paper.secondary) }
        if !cloze || masked == nil || revealed {
            HStack {
                Text(verbatim: entry.word).font(.code(29)).fixedSize(horizontal: false, vertical: true)
                Pronounce(text: entry.word)
            }
        }
    }

    private func card(_ entry: VocabularyEntry) -> some View {
        VStack(alignment: .leading, spacing: 19) {
            Picker("练习模式", selection: $cloze) {
                Text("原句填空").tag(true); Text("单词回忆").tag(false)
            }.pickerStyle(.segmented).frame(maxWidth: 260).disabled(model.revealed)
            Text(entry.review == nil ? "学习新词" : "到期复习").foregroundStyle(paper.secondary)
            question(entry, sentence: model.card?.context, revealed: model.revealed)
            if model.revealed {
                Divider()
                if let card = model.card, card.definitionSource != .unavailable {
                    Text(card.definitionSource == .encounter ? "保存时的释义" : "当前释义").font(.caption).foregroundStyle(paper.secondary)
                    DefinitionText(definition: card.definition)
                } else { Text("还没有保存释义。") }
                if let url = model.card?.sourceURL { Link("打开出处", destination: url) }
                if !entry.notes.isEmpty { Text(verbatim: entry.notes) }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) { answerButtons }
                    VStack(alignment: .leading, spacing: 15) { answerButtons }
                }.buttonStyle(InkButton(primary: false))
            } else {
                Button("揭晓答案") { model.reveal() }.keyboardShortcut(.space, modifiers: [])
                    .buttonStyle(InkButton()).accessibilityIdentifier("Reveal meaning")
            }
            if model.examples.count > 1 {
                Button("换一句", systemImage: "arrow.triangle.2.circlepath") { hint = false; model.changeSentence() }
            }
            if let error = model.historyError {
                Text(error); Button("重试") { Task { await model.load() } }
            }
        }.disabled(model.loading || model.busy)
    }
    private func retryCard(_ index: Int) -> some View {
        let entry = model.retry[index]
        return VStack(alignment: .leading, spacing: 20) {
            Text("本轮重练　\(index + 1) / \(model.retry.count)").font(.headline)
            Text("重练不会更改排期或遗忘计数。").foregroundStyle(paper.secondary)
            question(entry, sentence: entry.history.first?.context, revealed: retryRevealed)
            if retryRevealed {
                DefinitionText(definition: entry.definition)
                HStack {
                    Button("还没想起") { advance(false) }.buttonStyle(InkButton(primary: false))
                    Button("想起来了") { advance(true) }.buttonStyle(InkButton())
                }
            } else { Button("揭晓答案") { retryRevealed = true }.buttonStyle(InkButton()) }
        }
    }
    private func advance(_ yes: Bool) {
        if yes { recalled += 1 }
        retryIndex = (retryIndex ?? 0) + 1; hint = false; retryRevealed = false
    }
    private var summary: some View {
        VStack(alignment: .leading, spacing: 12) {
            Sketch(.cat).frame(width: 168).frame(maxWidth: .infinity)
            Text("今天的复习已完成").font(.journal(26)).accessibilityIdentifier("Review complete for now")
            Text("忘了 \(model.summary.forgot)　模糊 \(model.summary.fuzzy)　记得 \(model.summary.remembered)")
            if retryIndex != nil { Text("重练时想起 \(recalled) / \(model.retry.count) 个词") }
            if !model.retry.isEmpty {
                Button("再练这 \(model.retry.count) 个词") { retryIndex = 0; recalled = 0; hint = false }
                    .buttonStyle(InkButton())
            }
        }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack {
                Text("今日复习").font(.journal(26))
                Spacer(); Button("完成") { dismiss() }.accessibilityIdentifier("Done")
            }
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    if let error = model.error {
                        Text(error).foregroundStyle(.red)
                        Button("重新载入") { Task { await model.load() } }
                    } else if !model.loaded { ProgressView() }
                    else if let entry = model.queue.first {
                        Text("待复习 \(model.dueCount)　·　今日剩余新词额度 \(model.remainingNew)")
                            .font(.callout).foregroundStyle(paper.secondary)
                        card(entry)
                    } else if let i = retryIndex, model.retry.indices.contains(i) { retryCard(i) }
                    else { summary }
                    Divider()
                    if let receipt = model.lastAnswer {
                        Text("已完成 \(model.summary.total) 个词").accessibilityIdentifier("This session: \(model.summary.total) answered")
                        Text(verbatim: "\(receipt.word) · 下次复习 \(receipt.dueAt.formatted(date: .abbreviated, time: .shortened))").font(.caption)
                    }
                    Text("每天最多学习 20 个新词。仅自评会调整复习日期。").font(.caption).foregroundStyle(paper.secondary)
                }.frame(maxWidth: .infinity, alignment: .leading)
            }.accessibilityIdentifier("review-scroll")
        }.padding(24).frame(minWidth: 300, idealWidth: 650, minHeight: 440, idealHeight: 640)
            .modifier(PaperSurface()).task { await model.load() }
            .onDisappear { voice.stop(); model.stop() }
            .onChange(of: model.queue.first?.id) { hint = false }
            .onReceive(NotificationCenter.default.publisher(for: .rememberMeVocabularyChanged).receive(on: RunLoop.main)) { _ in
                if !model.busy { Task { await model.load() } }
            }
            .onChange(of: scenePhase) {
                if scenePhase == .active && !model.busy { Task { await model.load() } }
            }
    }
}
