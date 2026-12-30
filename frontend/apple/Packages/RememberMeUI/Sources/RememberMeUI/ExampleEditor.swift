import SwiftUI
import RememberMeCore

/// Only a copy for practice. Neither the imported record nor its sync payload is changed.
struct ExampleEditor: View {
    let repository: LocalRepository
    let entry: VocabularyEntry
    let record: Encounter
    @State private var draft = ""
    @State private var pinned = false
    @State private var meaning = ""
    @State private var held: LearningCopy?
    @State private var error: String?
    @State private var restoring = false
    @State private var busy = true
    @Environment(\.dismiss) var dismiss

    private func save(reset: Bool) {
        busy = true
        Task {
            defer { busy = false }
            do {
                try await repository.setCopy(entry: entry, record: record, previous: held, text: reset ? nil : draft, pinned: !reset && pinned, meaning: meaning.isEmpty ? nil : meaning)
                dismiss()
            } catch { self.error = error.localizedDescription }
        }
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("编辑学习例句").font(.title2.bold())
                Text("原始记录").foregroundStyle(.secondary)
                Text(verbatim: record.context.isEmpty ? "未记录原句" : record.context).textSelection(.enabled)
                TextField("学习副本", text: $draft, axis: .vertical).textFieldStyle(.roundedBorder).lineLimit(3...7)
                if !record.definition.studySenses.isEmpty {
                    Picker("本句义项", selection: $meaning) {
                        Text("默认释义").tag("")
                        ForEach(Array(record.definition.studySenses.enumerated()), id: \.offset) { _, option in
                            Text(verbatim: option.0).tag(option.0)
                        }
                    }
                }
                Toggle("设为首选例句", isOn: $pinned)
                Divider()
                Text("填空预览").font(.headline)
                Text(verbatim: ReviewCardContent.cloze(entry.word, in: draft) ?? "请在句中包含完整的目标词。")
                Text("副本仅用于本机学习，原始记录、备份和同步内容不变。").foregroundStyle(.secondary).font(.caption)
                if let error { Text(error).foregroundStyle(.red) }
                HStack {
                    Button("取消") { dismiss() }
                    if held != nil { Button("恢复原句") { restoring = true } }
                    Spacer()
                    Button("保存例句") { save(reset: false) }.buttonStyle(InkButton())
                        .disabled(draft.count > 1500 || !ReviewCardContent.containsWord(entry.word, in: draft))
                }.disabled(busy)
            }.padding(24)
        }.frame(minWidth: 300, idealWidth: 590, minHeight: 405, idealHeight: 560).modifier(PaperSurface())
        .task {
            do {
                held = try await repository.learningCopy(entry: entry, record: record)
                draft = held?.text ?? record.context; pinned = held?.pinned ?? false; meaning = held?.meaning ?? ""
            } catch { self.error = error.localizedDescription }
            busy = false
        }
        .alert("移除学习副本并恢复原句？", isPresented: $restoring) {
            Button("取消", role: .cancel) {}
            Button("恢复", role: .destructive) { save(reset: true) }
        }
    }
}

struct LearningCopy: Codable, Equatable, Sendable {
    var text: String
    var pinned: Bool
    var meaning: String?
}

extension LocalRepository {
    private func copyFile(_ entry: VocabularyEntry) -> URL {
        let hash = LegacyCodec.digest(Data((owner + "\u{0}" + entry.id + "\u{0}" + entry.word + "\u{0}" + String(entry.createdAt)).utf8))
        return storageURL.appendingPathExtension("learning").appendingPathComponent(hash + ".json")
    }
    private func key(_ record: Encounter) -> String {
        LegacyCodec.digest(Data([record.id, String(record.timestamp), record.url, record.context].joined(separator: "\u{0}").utf8))
    }
    private func copies(_ entry: VocabularyEntry) throws -> [String: LearningCopy] {
        let url = copyFile(entry)
        guard FileManager.default.fileExists(atPath: url.path) else { return [:] }
        return try JSONDecoder().decode([String: LearningCopy].self, from: Data(contentsOf: url))
    }
    func learningCopy(entry: VocabularyEntry, record: Encounter) throws -> LearningCopy? {
        try copies(entry)[key(record)]
    }
    func setCopy(entry: VocabularyEntry, record: Encounter, previous: LearningCopy?, text: String?, pinned: Bool, meaning: String? = nil) throws {
        guard let current = try self.entry(entry.id), !current.deleted, current.version == entry.version,
              current.history.contains(record), current.word == entry.word else { throw ClientError.conflict("记录已经变化，请重新打开") }
        let url = copyFile(current)
        var saved = try copies(current)
        let id = key(record)
        guard saved[id] == previous else { throw ClientError.conflict("副本已在另一个窗口更改") }
        if let text {
            guard text.count <= 1500, ReviewCardContent.containsWord(entry.word, in: text) else { throw ClientError.invalidData("例句需要包含目标单词") }
            if let meaning, !record.definition.studySenses.contains(where: { $0.0 == meaning }) { throw ClientError.invalidData("义项已经变更") }
            if pinned { saved = saved.mapValues { LearningCopy(text: $0.text, pinned: false, meaning: $0.meaning) } }
            saved[id] = LearningCopy(text: text, pinned: pinned, meaning: meaning)
        } else { saved[id] = nil }
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try JSONEncoder().encode(saved).write(to: url, options: .atomic)
        NotificationCenter.default.post(name: .rememberMeVocabularyChanged, object: nil)
    }
    func studyHistory(_ entry: VocabularyEntry) throws -> [Encounter] {
        let saved = try copies(entry)
        var rows = try history(entry.id, limit: 20)
        if saved.values.contains(where: \.pinned), !rows.contains(where: { saved[key($0)]?.pinned == true }),
           let older = try self.entry(entry.id)?.history.first(where: { saved[key($0)]?.pinned == true }) {
            rows.insert(older, at: 0)
        }
        var pin: Int?
        for i in rows.indices {
            if let copy = saved[key(rows[i])] {
                rows[i].context = copy.text
                if let meaning = copy.meaning, rows[i].definition.studySenses.contains(where: { $0.0 == meaning }) {
                    rows[i].definition = .object(["meanings": .array([.object(["definitions": .array([.object(["definition": .string(meaning)])])])])])
                }
                if copy.pinned { pin = i }
            }
        }
        if let pin { let record = rows.remove(at: pin); rows.insert(record, at: 0) }
        return rows
    }
    func discardCopies(_ entry: VocabularyEntry) throws {
        try removeRelations(for: entry.id)
        let url = copyFile(entry)
        if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
    }
}


/// Links are local study preferences. Keep both vocabulary lifecycles independent.
extension LocalRepository {
    private func formsURL() -> URL {
        storageURL.appendingPathExtension("forms-" + LegacyCodec.digest(Data(owner.utf8)) + ".json")
    }

    private func formMap() throws -> [String: [String]] {
        guard FileManager.default.fileExists(atPath: formsURL().path) else { return [:] }
        return try JSONDecoder().decode([String: [String]].self, from: Data(contentsOf: formsURL()))
    }

    func related(_ id: String) throws -> [VocabularyEntry] {
        try (formMap()[id] ?? []).compactMap { key in
            guard let word = try entry(key, includeHistory: false), !word.deleted else { return nil }
            return word
        }
    }

    func setRelation(from id: String, to peer: String, linked: Bool) throws {
        guard id != peer, try entry(id, includeHistory: false)?.deleted == false,
              try entry(peer, includeHistory: false)?.deleted == false else { throw ClientError.missingEntry }
        var map = try formMap()
        for (a, b) in [(id, peer), (peer, id)] {
            var list = (map[a] ?? []).filter { $0 != b }
            if linked { list.append(b) }
            map[a] = list.isEmpty ? nil : list
        }
        try JSONEncoder().encode(map).write(to: formsURL(), options: .atomic)
    }
    func removeRelations(for id: String) throws {
        var map = try formMap()
        guard let links = map.removeValue(forKey: id) else { return }
        for peer in links { map[peer]?.removeAll { $0 == id } }
        try JSONEncoder().encode(map).write(to: formsURL(), options: .atomic)
    }
}

struct RelatedWords: View {
    var repository: LocalRepository
    var entry: VocabularyEntry
    var select: (String) -> Void
    @State private var query = ""
    @State private var matches: [VocabularyEntry] = []
    @State private var linked: [VocabularyEntry] = []
    @State private var problem: String?

    private func toggle(_ word: VocabularyEntry, link: Bool) {
        Task {
            do {
                try await repository.setRelation(from: entry.id, to: word.id, linked: link)
                linked = try await repository.related(entry.id)
                query = ""
            } catch { problem = error.localizedDescription }
        }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 13) {
            Text("关联词形").font(.headline)
            Text("仅在本机关联，两个单词分别计数和复习。").font(.caption).foregroundStyle(.secondary)
            ForEach(linked) { word in
                HStack {
                    Button(word.word) { select(word.id) }.font(.code())
                    Spacer()
                    Button("解除关联") { toggle(word, link: false) }
                }
            }
            TextField("从词库中查找其他词形", text: $query).textFieldStyle(.roundedBorder)
            ForEach(matches) { word in
                HStack {
                    Text(verbatim: word.word).font(.code())
                    Spacer()
                    Button("确认关联") { toggle(word, link: true) }
                }
            }
            if let problem { Text(problem).foregroundStyle(.red) }
        }.task { do { linked = try await repository.related(entry.id) } catch { problem = error.localizedDescription } }
        .task(id: query) {
            matches = []
            guard !query.isEmpty else { return }
            do {
                try await Task.sleep(for: .milliseconds(200))
                let rows = try await repository.entries(search: query, limit: 12)
                guard !Task.isCancelled else { return }
                matches = rows.filter { candidate in candidate.id != entry.id && !linked.contains { $0.id == candidate.id } }
            } catch is CancellationError { }
            catch { problem = error.localizedDescription }
        }
    }
}
