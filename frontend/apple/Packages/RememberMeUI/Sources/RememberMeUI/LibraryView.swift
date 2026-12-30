import SwiftUI
import RememberMeCore
import UniformTypeIdentifiers

struct VocabularyLibrary: View {
    @ObservedObject var model: VocabularyModel
    @ObservedObject var studio: Studio
    var add: () -> Void
    var edit: () -> Void
    var screenshot: () -> Void
    @Environment(\.colorScheme) var scheme
    @State private var exporting = false
    @State private var filter = false

    private var list: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 3) {
                HStack {
                    Text(model.search.isEmpty ? "我的单词" : "匹配结果")
                    Spacer()
                    Menu {
                        Button("按遗忘次数") { model.sort = .count; Task { await model.reload() } }
                        Button("按更新时间") { model.sort = .updated; Task { await model.reload() } }
                    } label: { Image(systemName: "line.3.horizontal.decrease") }.fixedSize()
                }.font(.callout).foregroundStyle(.secondary).padding(.horizontal, 11)
                ForEach(model.entries) { entry in
                    Button {
                        model.selection = entry.id; studio.showingDetail = true
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 5) {
                                Text(verbatim: entry.word).font(.code(16)).lineLimit(2)
                                if let meaning = entry.definition.shortMeaning {
                                    Text(verbatim: meaning).foregroundStyle(.secondary).font(.callout).lineLimit(1)
                                }
                            }
                            Spacer()
                            Text(entry.count?.formatted() ?? "–").font(.code(13)).foregroundStyle(.secondary)
                        }.padding(11).frame(minHeight: 53)
                        .background(model.selection == entry.id ? Paper(scheme: scheme).selection : .clear, in: RoundedRectangle(cornerRadius: 10))
                        .contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityIdentifier("word-\(entry.id)")
                }
                if model.hasMoreEntries {
                    Button("显示更多单词") { Task { await model.moreEntries() } }.disabled(model.loadingEntries)
                }
                if model.loadingEntries { ProgressView() }
                if model.entries.isEmpty && !model.loadingEntries {
                    Text(model.search.isEmpty ? "还没有单词" : "没有匹配的单词").foregroundStyle(.secondary).padding()
                }
            }
        }
    }
    private var actions: some View {
        HStack(spacing: 12) {
            #if os(macOS)
            Button(action: screenshot) { Label("截图取词", systemImage: "viewfinder") }.disabled(model.lookup == nil)
            #endif
            Button { filter = true } label: { Label("筛选练习", systemImage: "headphones") }.disabled(model.entries.isEmpty)
            Button { exporting = true } label: { Label("Anki", systemImage: "square.and.arrow.up") }.disabled(model.entries.isEmpty)
        }.buttonStyle(.bordered)
    }
    @ViewBuilder private var detail: some View {
        if let entry = model.detail, entry.id == model.selection {
            WordDetails(entry: entry, model: model, studio: studio, edit: edit)
                .id(entry.id)
        } else if model.entries.isEmpty && model.search.isEmpty {
            VStack(spacing: 14) {
                Sketch(.plant).frame(maxWidth: 190)
                Text("从第一个词开始").font(.title2)
                Button("添加单词", action: add).buttonStyle(InkButton())
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        } else { ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity) }
    }
    var body: some View {
        GeometryReader { g in
            let compact = g.size.width < 630
            VStack(alignment: .leading, spacing: 18) {
                if compact && studio.showingDetail, model.detail != nil {
                    Button("词库", systemImage: "chevron.left") { studio.showingDetail = false }.buttonStyle(.plain)
                    detail
                } else {
                    ViewThatFits(in: .horizontal) {
                        HStack { Text("我的词库").font(.journal()); Spacer(); actions }
                        VStack(alignment: .leading) { Text("我的词库").font(.journal()); actions }
                    }
                    if compact {
                        TextField("搜索单词、原句或笔记", text: $model.search).textFieldStyle(.roundedBorder)
                    }
                    HStack(alignment: .top, spacing: 20) {
                        list.frame(maxWidth: compact ? .infinity : 225)
                        if !compact { Divider(); detail }
                    }
                    HStack {
                        Text(model.search.isEmpty ? "共 \(studio.total) 个词" : "共 \(model.entries.count) 个结果")
                        Spacer(); Text(model.status).lineLimit(1)
                    }.font(.caption).foregroundStyle(.secondary)
                }
            }.padding(compact ? 16 : 28)
        }
        .onChange(of: model.entries.map(\.id), initial: true) {
            if !model.entries.contains(where: { $0.id == model.selection }) {
                model.selection = model.entries.first?.id
                studio.showingDetail = false
            }
        }
        .sheet(isPresented: $exporting) { StudySelection(model: model, studio: studio, anki: true) }
        .sheet(isPresented: $filter) { StudySelection(model: model, studio: studio, anki: false) }
    }
}

struct WordDetails: View {
    let entry: VocabularyEntry
    @ObservedObject var model: VocabularyModel
    @ObservedObject var studio: Studio
    let edit: () -> Void
    @State private var tab = 0
    @State private var deleting = false
    @State private var resetting = false
    @State private var source: Encounter?
    @Environment(\.colorScheme) var scheme
    private var owner: String { model.activeOwner }
    private var records: [Encounter] {
        tab == 2 ? model.records : model.records.filter { !$0.context.isEmpty }
    }
    private var item: StudyWord {
        StudyWord(entry, record: model.records.first { ReviewCardContent.containsWord(entry.word, in: $0.context) })
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                HStack {
                    Text(verbatim: entry.word).font(.code(31)).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
                    Pronounce(text: entry.word)
                    Spacer()
                    Button(action: edit) { Image(systemName: "square.and.pencil") }
                        .accessibilityIdentifier("Edit definition and notes").help("编辑释义与笔记")
                }.buttonStyle(.plain)
                if let meaning = entry.definition.shortMeaning {
                    Text(verbatim: meaning).font(.title3.weight(.medium)).textSelection(.enabled)
                }
                if let sentence = entry.definition.studySenses.first?.0, sentence != entry.definition.shortMeaning {
                    Text(verbatim: sentence).font(.body).textSelection(.enabled)
                }
                DisclosureGroup("完整释义与笔记") {
                    DefinitionText(definition: entry.definition).frame(maxWidth: .infinity, alignment: .leading)
                    if !entry.notes.isEmpty { Text(verbatim: entry.notes).textSelection(.enabled) }
                }
                if let origin = entry.captureOrigin {
                    Text("采集来源").font(.headline)
                    Text(verbatim: origin.text).textSelection(.enabled)
                    if let url = origin.navigableURL { Link(destination: url) { Text(verbatim: origin.sourceURL ?? "") } }
                    else if let source = origin.sourceURL { Text(verbatim: source) }
                }
                HStack {
                    Text("遗忘计数　\(entry.count?.formatted() ?? "未记录")")
                        .accessibilityIdentifier("Forgotten: \(entry.count?.formatted() ?? "Not recorded")")
                    Spacer()
                    Button("重置计数") { resetting = true }.accessibilityIdentifier("Reset count")
                }.foregroundStyle(.secondary)
                Picker("详情", selection: $tab) {
                    Text("原句").tag(0); Text("用法").tag(1); Text("记录 \(model.recordCount)").tag(2)
                }.pickerStyle(.segmented).labelsHidden()
                if tab == 1 {
                    ForEach(Array(entry.definition.studySenses.enumerated()), id: \.offset) { _, pair in
                        Text(verbatim: pair.0)
                        if !pair.1.isEmpty { Text(verbatim: pair.1).foregroundStyle(.secondary) }
                        Divider()
                    }
                    if entry.definition.studySenses.isEmpty { Text("还没有词典例句，可在笔记里补充搭配。") }
                    if !entry.notes.isEmpty { Text(verbatim: entry.notes) }
                    Button("编辑笔记", action: edit)
                    if let repository = model.repository {
                        Divider()
                        RelatedWords(repository: repository, entry: entry) { model.selection = $0 }
                    }
                } else {
                    if records.isEmpty { Text(tab == 0 ? "暂无原句，仍可听写这个词。" : "还没有记录").foregroundStyle(.secondary) }
                    ForEach(records) { record in
                        VStack(alignment: .leading, spacing: 7) {
                            HStack {
                                Text(formatTimestamp(record.timestamp)).font(.caption).foregroundStyle(.secondary)
                                Spacer()
                                if !record.context.isEmpty { Pronounce(text: record.context) }
                            }
                            Text(highlighted(record.context.isEmpty ? "未记录原句" : record.context, word: entry.word, paper: Paper(scheme: scheme)))
                                .textSelection(.enabled)
                            if let url = record.navigableURL { Link(destination: url) { Text(verbatim: record.url).font(.caption) } }
                            else if !record.url.isEmpty { Text(verbatim: record.url).font(.caption) }
                            Button("编辑学习例句") { source = record }.font(.caption)
                            Divider()
                        }
                    }
                    if model.records.count < model.recordCount {
                        Button("显示更多记录") { Task { await model.moreRecords() } }.disabled(model.loadingRecords)
                    }
                }
                Button("删除单词", role: .destructive) { deleting = true }.accessibilityIdentifier("Delete word")
            }.padding(.horizontal, 4).frame(maxWidth: .infinity, alignment: .leading)
        }
        .safeAreaInset(edge: .bottom) {
            HStack {
                Button("记一次遗忘") { let expected = owner; Task { await model.record(expectedOwner: expected) } }
                    .buttonStyle(InkButton(primary: false)).accessibilityIdentifier("Record once forgotten")
                Spacer()
                Button("听写这个词", systemImage: "headphones") { studio.open(.dictate, words: [item]) }.buttonStyle(InkButton())
            }.padding(.vertical, 10).background(Paper(scheme: scheme).page)
        }
        .alert("删除单词和全部历史记录？", isPresented: $deleting) {
            Button("取消", role: .cancel) {}.accessibilityIdentifier("Cancel")
            Button("删除", role: .destructive) {
                let expected = owner
                Task { if model.selection == entry.id { await model.delete(expectedOwner: expected) } }
            }.accessibilityIdentifier("Delete")
        }
        .alert("重置遗忘计数？", isPresented: $resetting) {
            Button("取消", role: .cancel) {}
            Button("重置") {
                let expected = owner
                Task { if model.selection == entry.id { await model.reset(expectedOwner: expected) } }
            }
        } message: { Text("所有历史记录和复习日期都会保留。") }
        .sheet(item: $source) { record in
            if let repo = model.repository { ExampleEditor(repository: repo, entry: entry, record: record) }
        }
    }
}

struct AnkiDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.plainText] }
    var text: String
    init(text: String) { self.text = text }
    init(configuration: ReadConfiguration) throws { text = String(decoding: configuration.file.regularFileContents ?? Data(), as: UTF8.self) }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: Data(text.utf8)) }
    static func field(_ value: String) -> String {
        value.components(separatedBy: .newlines.union(.init(charactersIn: "\t"))).joined(separator: " ")
            .replacingOccurrences(of: "\"", with: "\"\"")
    }
    static func cards(_ words: [StudyWord], sentences: Bool, links: Bool) -> String {
        "#separator:tab\n#html:false\n" + words.map {
            let back = [$0.meaning, sentences ? $0.sentence : "", links ? $0.url : ""].filter { !$0.isEmpty }.joined(separator: " · ")
            return "\"\(field($0.word))\"\t\"\(field(back))\""
        }.joined(separator: "\n")
    }
}

struct StudySelection: View {
    @ObservedObject var model: VocabularyModel
    @ObservedObject var studio: Studio
    let anki: Bool
    @Environment(\.dismiss) var dismiss
    @State private var words: [StudyWord] = []
    @State private var selected = Set<String>()
    @State private var sentences = false
    @State private var links = false
    @State private var export = false
    @State private var error: String?
    @State private var loading = true
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack {
                Text(anki ? "导出 Anki 词卡" : "筛选练习").font(.title2.bold())
                Spacer(); Button("关闭") { dismiss() }
            }
            if loading { ProgressView() }
            else if let error { Text(error).foregroundStyle(.red) }
            else {
                Toggle("全选 \(words.count) 个词", isOn: Binding(get: { selected.count == words.count }, set: { selected = $0 ? Set(words.map(\.id)) : [] }))
                List(words) { word in
                    Toggle(isOn: Binding(get: { selected.contains(word.id) }, set: { on in
                        if on { selected.insert(word.id) } else { selected.remove(word.id) }
                    })) {
                        VStack(alignment: .leading) {
                            Text(verbatim: word.word).font(.code())
                            Text(verbatim: word.meaning).font(.callout)
                            if sentences { Text(verbatim: word.sentence).font(.caption) }
                            if links { Text(verbatim: word.url).font(.caption) }
                        }
                    }
                }.scrollContentBackground(.hidden)
                if anki {
                    Toggle("包含原句", isOn: $sentences)
                    Toggle("包含来源网址", isOn: $links)
                    Text("原句和网址可能含有私人阅读内容。").font(.caption)
                }
                Button(anki ? "导出 \(selected.count) 张词卡" : "开始听写（最多 10 词）") {
                    if anki { export = true }
                    else {
                        let subset = Array(words.filter { selected.contains($0.id) }.prefix(10))
                        dismiss(); studio.open(.dictate, words: subset)
                    }
                }.buttonStyle(InkButton()).disabled(selected.isEmpty)
            }
        }.padding(24).frame(minWidth: 300, idealWidth: 560, minHeight: 430, idealHeight: 620).modifier(PaperSurface())
        .task {
            guard let repo = model.repository else { return }
            defer { loading = false }
            let query = model.search
            do {
                let entries = try await repo.studyEntries(query: query, sort: model.sort)
                guard !Task.isCancelled, model.repository === repo else { return }
                words = entries.map { entry in
                    let hit = query.isEmpty ? nil : entry.history.first { $0.context.localizedCaseInsensitiveContains(query) || $0.url.localizedCaseInsensitiveContains(query) }
                    return StudyWord(entry, record: hit ?? entry.history.first { !$0.context.isEmpty })
                }
                selected = Set(words.map(\.id))
            } catch { self.error = error.localizedDescription }
        }
        .fileExporter(isPresented: $export, document: AnkiDocument(text: AnkiDocument.cards(words.filter { selected.contains($0.id) }, sentences: sentences, links: links)), contentType: .plainText, defaultFilename: "remember-me-anki.txt") { result in
            if case .failure(let problem) = result { error = problem.localizedDescription }
        }
    }
}
