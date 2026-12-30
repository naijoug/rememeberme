import SwiftUI
import RememberMeCore

struct SavedLesson: Identifiable, Equatable {
    let id: String
    var title: String
    var url: URL?
    var words: [StudyWord]
    var sentences: [String]
    var art: Sketch.Subject = .books
    var sample = false

    static let heron = SavedLesson(id: "sample", title: "The Art of Stillness", words: [
        StudyWord("still", "adj. 静止的，一动不动的", "At the edge of the lake, a heron stood perfectly still."),
        StudyWord("ripple", "n. 涟漪", "A ripple crossed the water."),
        StudyWord("precision", "n. 精确，准确", "The bird tilted its head, then struck with astonishing precision."),
        StudyWord("notice", "v. 注意到", "Only then did I notice how quiet the world had become.")
    ], sentences: ["At the edge of the lake, a heron stood perfectly still. For a long time, I watched it wait.",
                  "A ripple crossed the water. The bird tilted its head, then struck with astonishing precision.",
                  "Only then did I notice how quiet the world had become."], art: .heron, sample: true)

    mutating func append(_ word: StudyWord) {
        if !word.sentence.isEmpty && !sentences.contains(word.sentence) { sentences.append(word.sentence) }
        if !words.contains(where: { $0.id == word.id }) { words.append(word) }
    }

    static func groups(_ entries: [VocabularyEntry]) -> [SavedLesson] {
        var groups = [String: SavedLesson]()
        var order = [String]()
        for entry in entries {
            for record in entry.history {
                guard let url = record.navigableURL, url.user == nil else { continue }
                // Ignore only the trailing replay marker added by the extension.
                var components = URLComponents(url: url, resolvingAgainstBaseURL: false)
                if let fragment = components?.percentEncodedFragment,
                   let suffix = fragment.range(of: #"(?:^|&)rm-video=(?:[0-9]|1[0-5])&t=[0-9]{1,9}(?:\.[0-9]{1,3})?$"#, options: .regularExpression) {
                    let prefix = String(fragment[..<suffix.lowerBound])
                    components?.percentEncodedFragment = prefix.isEmpty ? nil : prefix
                }
                let key = components?.url?.absoluteString ?? url.absoluteString
                if groups[key] == nil {
                    let page = url.lastPathComponent.removingPercentEncoding ?? url.lastPathComponent
                    let name = page.isEmpty || page == "/" ? url.host ?? key : page.replacingOccurrences(of: "-", with: " ")
                    groups[key] = SavedLesson(id: key, title: name, url: url, words: [], sentences: [])
                    order.append(key)
                }
                groups[key]?.append(StudyWord(entry, record: record))
            }
        }
        return order.compactMap { groups[$0] }
    }
}

struct SourcesView: View {
    @ObservedObject var model: VocabularyModel
    @ObservedObject var studio: Studio
    @State private var sources: [SavedLesson] = []
    @State private var search = ""
    @State private var loading = true
    private var filtered: [SavedLesson] {
        sources.filter { item in
            search.isEmpty || item.title.localizedCaseInsensitiveContains(search)
                || item.id.localizedCaseInsensitiveContains(search)
                || item.sentences.contains { $0.localizedCaseInsensitiveContains(search) }
        }
    }
    var body: some View {
        JournalPage("浏览器摘录") {
            if let item = studio.lesson {
                Button("返回摘录", systemImage: "chevron.left") { studio.lesson = nil }.buttonStyle(.plain)
                Sketch(item.art).frame(maxHeight: 204).frame(maxWidth: .infinity)
                Text(verbatim: item.title).font(.title.bold())
                Text("\(item.words.count) 个词 · \(item.sentences.count) 条原句").foregroundStyle(.secondary)
                if let url = item.url { Link("打开原文", destination: url) }
                ForEach([StudioPage.reading, .senses, .dictate, .rewrite, .conversation], id: \.self) { section in
                    Divider()
                    Button {
                        if section == .conversation {
                            studio.sceneIndex = item.art == .heron ? 2 : (item.words.contains { $0.word.lowercased() == "rollout" } ? 1 : 0)
                        }
                        studio.open(section, words: item.words, lesson: item)
                    } label: {
                        HStack {
                            Label(section.rawValue, systemImage: section.symbol); Spacer()
                            if section == .senses { Text("词库与示例").font(.caption).foregroundStyle(.secondary) }
                            if section == .conversation { Text("示例对话").font(.caption).foregroundStyle(.secondary) }
                            Image(systemName: "chevron.right")
                        }
                            .contentShape(Rectangle())
                    }.buttonStyle(.plain).disabled(section == .rewrite && item.sentences.isEmpty)
                }
            } else {
                TextField("按来源、网址或原句查找", text: $search).textFieldStyle(.roundedBorder)
                if loading { ProgressView() }
                if !loading && sources.isEmpty {
                    Text("保存含来源网址的词条后，会在这里按文章整理。可先体验示例。").foregroundStyle(.secondary)
                } else if !loading && filtered.isEmpty { Text("未找到匹配的摘录。") }
                ForEach(filtered + (search.isEmpty ? [.heron] : [])) { item in
                    HStack(spacing: 16) {
                        Sketch(item.art).frame(width: 84)
                        Button { studio.lesson = item } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(verbatim: item.title).font(.headline).lineLimit(2)
                                Text(verbatim: item.sample ? "示例文章" : item.url?.host ?? "").font(.caption)
                                Text("\(item.words.count) 个词 · \(item.sentences.count) 条原句").foregroundStyle(.secondary)
                            }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                        Button("只练这篇") { studio.open(.dictate, words: item.words, lesson: item) }
                            .buttonStyle(.bordered)
                    }
                    Divider()
                }
            }
        }.task(id: model.scopeID) {
            guard let repo = model.repository else { return }
            loading = true
            defer { loading = false }
            do {
                let lessons = try await Task.detached(priority: .userInitiated) {
                    try await SavedLesson.groups(repo.studyEntries())
                }.value
                if !Task.isCancelled, model.repository === repo { sources = lessons }
            } catch { if !Task.isCancelled { model.error = error.localizedDescription } }
        }
    }
}

struct ReadingView: View {
    @ObservedObject var studio: Studio
    @Environment(\.colorScheme) private var scheme
    @State private var explain = false
    @AppStorage("rememberme.readerSize") private var fontSize = 21.0
    private var lesson: SavedLesson { studio.lesson ?? .heron }
    private var current: StudyWord { lesson.words[studio.readingIndex % lesson.words.count] }

    private var text: some View {
        VStack(alignment: .leading, spacing: 15) {
            Text(verbatim: lesson.sample ? "FIELD NOTES   /   示例随笔" : lesson.url?.host ?? "保存的原句").font(.caption).foregroundStyle(.secondary)
            Text(verbatim: lesson.title).font(.system(.largeTitle, design: .serif).weight(.semibold))
            Sketch(lesson.art).frame(maxWidth: 315).frame(maxWidth: .infinity)
            if lesson.sentences.isEmpty { Text("没有保存原句。可以打开原文或练习本篇单词。") }
            ForEach(Array(lesson.sentences.enumerated()), id: \.offset) { _, paragraph in
                Text(highlighted(paragraph, word: current.word, paper: Paper(scheme: scheme)))
                    .font(.system(size: fontSize, design: .serif)).lineSpacing(6)
                    .textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
            }
            if let url = lesson.url { Link("打开原文", destination: url) }
        }
    }

    private var margin: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("页边词典").font(.headline)
                Spacer()
                Menu("\(studio.readingIndex + 1) / \(lesson.words.count)") {
                    ForEach(lesson.words.indices, id: \.self) { i in
                        Button(lesson.words[i].word) { studio.readingIndex = i; explain = false }
                    }
                }.fixedSize()
            }
            HStack {
                Text(verbatim: current.word).font(.code(25)).lineLimit(3).minimumScaleFactor(0.7)
                Pronounce(text: current.word)
            }
            Text(verbatim: current.meaning.isEmpty ? "尚未保存释义" : current.meaning)
            if !current.sentence.isEmpty {
                Divider()
                HStack { Text("原句").foregroundStyle(.secondary); Pronounce(text: current.sentence) }
                Text(verbatim: current.sentence).font(.system(.body, design: .serif))
                if lesson.sample {
                    DisclosureGroup("句子讲解", isExpanded: $explain) {
                        Text(["stand still 表示站着不动。still 作副词也可以表示「仍然」。",
                        "ripple 在这里是可数名词，a ripple 指一道涟漪。",
                        "with precision 表示精准地，修饰动词 struck。",
                        "Only then 放在句首表强调，助动词 did 提到主语前，notice 用原形。"][studio.readingIndex])
                    }
                }
                Button("轻音复写", systemImage: "pencil.line") { studio.open(.rewrite, words: [current], lesson: lesson) }
                    .buttonStyle(.bordered)
            }
            Button("听写这个词", systemImage: "headphones") { studio.open(.dictate, words: [current], lesson: lesson) }
                .buttonStyle(InkButton())
            if lesson.words.count > 1 {
                Button("下一个词", systemImage: "chevron.forward") {
                    studio.readingIndex = (studio.readingIndex + 1) % lesson.words.count; explain = false
                }.buttonStyle(.plain)
            }
        }.padding(19).background(Paper(scheme: scheme).sidebar, in: RoundedRectangle(cornerRadius: 14))
    }
    var body: some View {
        JournalPage("原文精读") {
            HStack {
                Button("我的摘录", systemImage: "bookmark") { studio.open(.sources) }
                Spacer()
                Stepper("字号 \(Int(fontSize))", value: $fontSize, in: 16...30, step: 1).fixedSize()
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 28) {
                    text.frame(minWidth: 350, maxWidth: .infinity)
                    margin.frame(width: 275)
                }
                VStack(alignment: .leading, spacing: 23) { text; margin }
            }
        }
    }
}
