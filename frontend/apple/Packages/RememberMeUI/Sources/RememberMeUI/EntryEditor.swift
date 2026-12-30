import SwiftUI
import RememberMeCore
#if os(macOS)
import AppKit
#else
import UIKit
#endif

@MainActor final class EntryDraft: ObservableObject {
    @Published var word: String
    @Published var notes: String
    @Published var kind: EntryKind
    @Published var manualMeaning = ""
    @Published var english: JSONValue?
    @Published var chinese: JSONValue?
    @Published var englishError: String?
    @Published var chineseError: String?
    @Published var englishLoading = false
    @Published var chineseLoading = false
    @Published var saving = false
    let original: VocabularyEntry?
    let service: LookupService
    private var task: Task<Void, Never>?
    private var requestID = UUID()

    init(original: VocabularyEntry?, service: LookupService, capture: CaptureDraft? = nil, confirmedWord: String? = nil) {
        self.original = original; self.service = service
        word = original?.word ?? confirmedWord ?? ""; notes = original?.notes ?? ""
        if let capture, original == nil {
            let trimmed = LegacyCodec.trim(capture.text)
            word = trimmed.utf16.count <= 500 ? trimmed : ""
        }
        kind = original?.kind ?? .word
        english = original?.definition
        chinese = original?.definition["translation"]
    }
    func clearLookup() {
        task?.cancel(); requestID = UUID()
        englishLoading = false; chineseLoading = false; englishError = nil; chineseError = nil
        if original == nil { english = nil; chinese = nil }
    }
    func lookup() {
        clearLookup()
        let id = UUID(); requestID = id
        let input = word, service = service, refresh = original != nil
        englishLoading = true; chineseLoading = true
        task = Task {
            await withTaskGroup(of: Void.self) { group in
                group.addTask {
                    do {
                        let result = try await service.english(input, refresh: refresh)
                        await MainActor.run { if self.requestID == id { self.english = result; self.englishError = nil; self.englishLoading = false } }
                    } catch {
                        await MainActor.run { if self.requestID == id { self.englishError = error.localizedDescription; self.englishLoading = false } }
                    }
                }
                group.addTask {
                    do {
                        let result = try await service.chinese(input, refresh: refresh)
                        await MainActor.run { if self.requestID == id { self.chinese = result; self.chineseError = nil; self.chineseLoading = false } }
                    } catch {
                        await MainActor.run { if self.requestID == id { self.chineseError = error.localizedDescription; self.chineseLoading = false } }
                    }
                }
            }
        }
    }
    func definition() -> JSONValue {
        var fields = english?.fields ?? ["word": .string(LegacyCodec.normalize(word)), "phonetics": .array([]), "meanings": .array([])]
        if !manualMeaning.isEmpty {
            fields["source"] = .string("manual")
            fields["meanings"] = .array([.object(["partOfSpeech": .string("note"), "definitions": .array([.object(["definition": .string(manualMeaning)])])])])
        }
        if let chinese { fields["translation"] = chinese }
        return .object(fields)
    }
    func paste() {
        #if os(macOS)
        if let text = NSPasteboard.general.string(forType: .string) { word = text }
        #else
        if let text = UIPasteboard.general.string { word = text }
        #endif
    }
}

struct EntryEditor: View {
    @StateObject private var draft: EntryDraft
    @Environment(\.dismiss) private var dismiss
    let save: @MainActor (String, JSONValue, String, VocabularyEntry?, EntryKind) async -> Bool
    let failureMessage: @MainActor () -> String?
    let reviewed: (word: String, revise: () -> Void)?
    @State private var saveError: String?
    init(original: VocabularyEntry?, service: LookupService,
         capture: CaptureDraft? = nil,
         reviewed: (word: String, revise: () -> Void)? = nil,
         failureMessage: @escaping @MainActor () -> String? = { nil },
         save: @escaping @MainActor (String, JSONValue, String, VocabularyEntry?, EntryKind) async -> Bool) {
        _draft = StateObject(wrappedValue: EntryDraft(original: original, service: service, capture: capture, confirmedWord: reviewed?.word))
        self.reviewed = reviewed; self.save = save; self.failureMessage = failureMessage
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(draft.original == nil ? "添加单词" : "编辑释义与笔记").font(.journal(25))
            if let reviewed {
                HStack {
                    Text(verbatim: reviewed.word).font(.headline).lineLimit(1)
                    Spacer()
                    Button("修改单词和原句") { draft.clearLookup(); reviewed.revise() }.disabled(draft.saving)
                }
            } else {
                HStack {
                    TextField("英文单词或短语", text: $draft.word).font(.code(19)).accessibilityIdentifier("word-editor").disabled(draft.original != nil)
                    if draft.original == nil { Button("粘贴") { draft.paste() } }
                }
                Picker("类型", selection: $draft.kind) {
                    Text("单词").tag(EntryKind.word); Text("短语").tag(EntryKind.phrase)
                    Text("缩略词").tag(EntryKind.abbreviation); Text("专有名词").tag(EntryKind.properNoun)
                }
            }
            HStack {
                Button(draft.original == nil ? "查询释义" : "刷新释义") { draft.lookup() }
                    .disabled(!LegacyCodec.isEnglishWord(draft.word))
                Text("中文释义由已连接的服务或 MyMemory 提供。英文词典未命中时查询 Free Dictionary API。仅发送单词。").font(.caption).foregroundStyle(.secondary)
            }
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if draft.chineseLoading { ProgressView("Chinese translation") }
                    if let chinese = draft.chinese?["text"]?.text { Text(verbatim: chinese).textSelection(.enabled) }
                    if let error = draft.chineseError { Text(verbatim: error).foregroundStyle(.red).font(.caption) }
                    if draft.englishLoading { ProgressView("English definition") }
                    if let english = draft.english {
                        if english["source"]?.text == "wordnet" { Text("Offline English · WordNet").font(.caption).foregroundStyle(.secondary) }
                        if let base = english["word"]?.text, base != LegacyCodec.normalize(draft.word) { Text("Base form: \(base)").font(.caption) }
                        DefinitionText(definition: english)
                    }
                    if let error = draft.englishError { Text(verbatim: error).foregroundStyle(.red).font(.caption) }
                }.frame(maxWidth: .infinity, alignment: .leading)
            }.frame(minHeight: 80, maxHeight: 260)
            TextField("手动释义（可选，替换英文释义）", text: $draft.manualMeaning, axis: .vertical).accessibilityIdentifier("manual-meaning")
            TextField("笔记（可选）", text: $draft.notes, axis: .vertical)
            Text("可只保存单词。保存不会增加遗忘计数。").font(.caption).foregroundStyle(.secondary)
            if let saveError { Text(verbatim: saveError).font(.caption).foregroundStyle(.red) }
            HStack {
                Button("取消", role: .cancel) { draft.clearLookup(); dismiss() }.disabled(draft.saving)
                Button("保存") {
                    draft.saving = true
                    saveError = nil
                    Task {
                        let success = await save(draft.word, draft.definition(), draft.notes, draft.original, draft.kind)
                        draft.saving = false
                        if success { draft.clearLookup(); dismiss() }
                        else { saveError = failureMessage() ?? "The word could not be saved. Check the error and try again." }
                    }
                }.buttonStyle(InkButton()).accessibilityIdentifier("Save").disabled(LegacyCodec.normalize(draft.word).isEmpty || draft.saving)
                if draft.saving { ProgressView() }
            }
        }.textFieldStyle(.roundedBorder).padding(24).frame(minWidth: 300, idealWidth: 560).modifier(PaperSurface())
        .onChange(of: draft.word) { draft.clearLookup() }
        .onDisappear { draft.clearLookup() }
        .interactiveDismissDisabled(draft.saving)
    }
}
