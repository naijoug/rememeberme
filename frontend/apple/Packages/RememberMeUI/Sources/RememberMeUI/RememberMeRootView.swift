import Foundation
import SwiftUI
import UniformTypeIdentifiers
import RememberMeCore

#if os(macOS)
private struct RememberMeSettingsKey: FocusedValueKey {
    typealias Value = Binding<Bool>
}

public extension FocusedValues {
    var rememberMeSettings: Binding<Bool>? {
        get { self[RememberMeSettingsKey.self] }
        set { self[RememberMeSettingsKey.self] = newValue }
    }
}
#endif

public struct RememberMeRootView: View {
    @StateObject private var model = VocabularyModel()
    @ObservedObject private var connection = AccountConnectionModel.shared
    @State private var sceneID = UUID()
    @State private var importing = false
    @State private var importMode: ImportMode = .firstMigration
    @State private var adding = false
    @State private var editing = false
    @State private var exporting = false
    @State private var exportWarning = false
    @State private var replacing = false
    @State private var reviewing = false
    @State private var settings = false
    @State private var showingCaptures = false
    #if os(macOS)
    @State private var screenshot: ScreenshotSession?
    #endif
    @State private var showingImportRecovery = false
    @State private var addingOwner = "anonymous"
    @State private var editingOwner = "anonymous"
    @State private var importingOwner = "anonymous"
    @AppStorage("rememberme.appearance") private var appearance = "system"
    @Environment(\.scenePhase) private var scenePhase

    private let updates: AnyView?

    public init(updates: AnyView? = nil) { self.updates = updates }

    private func foregroundRefresh() async {
        if let repository = model.repository { await ReminderSettings.shared.reschedule(repository) }
        await model.refreshCaptures()
        await model.refreshInterruptedImports()
        if let account = model.account {
            await account.refreshReminderSelection()
            account.synchronize(automatic: false)
        }
    }
    @StateObject private var studio = Studio()
    @StateObject private var voice = ReaderVoice()
    @State private var collapsed = false
    @Environment(\.colorScheme) private var scheme
    @FocusState private var searching: Bool

    private func newWord() { addingOwner = model.activeOwner; adding = true }
    private func screenshotWord() {
        #if os(macOS)
        if model.lookup != nil { screenshot = ScreenshotSession(model: model) }
        #endif
    }
    private func editor() { editingOwner = model.activeOwner; editing = true }

    @ViewBuilder private var sections: some View {
        ForEach(StudioPage.allCases) { page in
            Button(page.rawValue, systemImage: page.symbol) { studio.open(page) }
        }
    }
    private var options: some View {
        Menu {
            #if os(macOS)
            Button("截图取词…", action: screenshotWord)
                .keyboardShortcut("k", modifiers: [.command, .shift])
                .disabled(model.lookup == nil || screenshot != nil)
            #endif
            Button("共享草稿 (\(model.captures.count))") { showingCaptures = true }
            Divider()
            Button("导入浏览器词库") { importingOwner = model.activeOwner; importMode = .firstMigration; importing = true }
            Button("合并旧版 JSON（会再次累加计数）") { importingOwner = model.activeOwner; importMode = .legacyMerge; importing = true }
            Button("合并完整备份") { importingOwner = model.activeOwner; importMode = .restoreMerge; importing = true }
            Button("替换本机词库…") { replacing = true }.disabled(model.activeOwner != "anonymous")
            Button("中断的导入 (\(model.interruptedImports.count))") { showingImportRecovery = true }
                .accessibilityIdentifier("Interrupted imports (\(model.interruptedImports.count))")
            Divider()
            Button("导出完整备份") { Task { await model.prepareExport(legacy: false) } }
            Button("导出兼容版 JSON…") { Task { await model.prepareExport(legacy: true) } }
            Divider()
            Button("设置") { settings = true }.accessibilityIdentifier("Settings")
        } label: { Image(systemName: "ellipsis.circle").frame(width: 29, height: 30) }
        .disabled(model.repository == nil || model.busy)
        .accessibilityLabel("更多选项").accessibilityIdentifier("Options")
        .fixedSize()
    }

    private var controls: some View {
        HStack(spacing: 12) {
            #if os(macOS)
            Button { if studio.page == .dictate { studio.open(.today) } else { collapsed.toggle() } } label: { Image(systemName: "sidebar.left") }.help("切换侧边栏").accessibilityIdentifier("studio-home")
            if studio.page != .today && studio.page != .dictate {
                Button { studio.open(.today) } label: { Image(systemName: "chevron.left") }.help("回到今天")
            }
            Spacer()
            Text("Remember Me").font(.headline)
            Spacer()
            if studio.page != .dictate {
            HStack {
                Image(systemName: "magnifyingglass")
                TextField("搜索单词、原句或笔记", text: $model.search).focused($searching)
                    .textFieldStyle(.plain)
                    .onChange(of: model.search) { if !model.search.isEmpty && studio.page != .library { studio.open(.library) } }
                if !model.search.isEmpty {
                    Button { model.search = "" } label: { Image(systemName: "xmark.circle.fill") }
                }
            }.foregroundStyle(.secondary).padding(.horizontal, 11).padding(.vertical, 7)
                .frame(maxWidth: 243).background(Paper(scheme: scheme).sidebar, in: Capsule())
                .overlay(Capsule().stroke(.secondary.opacity(0.24)))
            }
            #else
            Menu { sections } label: { Label("学习", systemImage: "line.3.horizontal") }.labelStyle(.iconOnly)
            Spacer()
            Text("Remember Me").font(.headline)
            Spacer()
            #endif
            Button(action: newWord) { Image(systemName: "plus").frame(width: 30, height: 32).contentShape(Rectangle()) }
                .accessibilityLabel("添加单词").accessibilityIdentifier("Add word")
                .help("添加单词").keyboardShortcut("n", modifiers: [.command, .shift]).disabled(model.lookup == nil || model.busy)
            Button { reviewing = true } label: { Image(systemName: "rectangle.on.rectangle").frame(width: 30, height: 32).contentShape(Rectangle()) }
                .keyboardShortcut("r", modifiers: [.command, .shift])
                .accessibilityIdentifier("Learn words").accessibilityLabel("今日复习")
                .disabled(model.repository == nil || model.busy)
            options
        }.buttonStyle(.plain).font(.system(size: 16)).padding(.horizontal, 20).padding(.vertical, 9)
    }

    @ViewBuilder private var workspace: some View {
        switch studio.page {
        case .today:
            TodayView(studio: studio, review: { reviewing = true }, add: newWord)
        case .library:
            VocabularyLibrary(model: model, studio: studio, add: newWord, edit: editor, screenshot: screenshotWord)
        case .sources: SourcesView(model: model, studio: studio)
        case .dictate: DictationView(words: studio.practice.isEmpty ? studio.recent : studio.practice)
        case .reading: ReadingView(studio: studio)
        case .senses: SenseExercise(extra: studio.quiz)
        case .rewrite: RewriteView(words: studio.practice.isEmpty ? studio.recent : studio.practice)
        case .conversation: DialogueView(studio: studio)
        }
    }

    private var navigation: some View {
        HStack(spacing: 0) {
            #if os(macOS)
            if !collapsed && studio.page != .dictate {
                StudioSidebar(studio: studio, settings: $settings)
            }
            #endif
            VStack(spacing: 0) {
                controls
                if model.repository == nil {
                    ProgressView(model.status).frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    workspace.id(studio.visit).frame(maxWidth: .infinity, maxHeight: .infinity)
                        .opacity(reviewing ? 0 : 1).accessibilityHidden(reviewing)
                }
                #if os(iOS)
                Divider()
                HStack {
                    ForEach([StudioPage.today, .library, .dictate], id: \.self) { page in
                        Button { studio.open(page) } label: {
                            VStack(spacing: 3) {
                                Image(systemName: page.symbol)
                                Text(page.rawValue).font(.caption)
                            }.frame(maxWidth: .infinity)
                        }.accessibilityIdentifier("studio-\(page.id)").foregroundStyle(studio.page == page ? Paper(scheme: scheme).blue : Paper(scheme: scheme).secondary)
                    }
                    Button { settings = true } label: {
                        VStack(spacing: 3) { Image(systemName: "gearshape"); Text("设置").font(.caption) }.frame(maxWidth: .infinity)
                    }.accessibilityIdentifier("Settings")
                }.buttonStyle(.plain).padding(.vertical, 9)
                #endif
            }
        }.foregroundStyle(Paper(scheme: scheme).ink)
        .modifier(PaperSurface()).environmentObject(voice)
        .onChange(of: studio.visit) {
            voice.stop()
            if studio.page != .library { model.search = ""; searching = false }
        }
        .onDisappear { voice.stop() }
    }

    private var backupActions: some View {
        VStack(alignment: .leading, spacing: 20) {
            Label("完整备份", systemImage: "externaldrive").font(.headline)
            Button("导出完整备份") { Task { await model.prepareExport(legacy: false) } }
                .buttonStyle(InkButton())
            Button("合并完整备份") { importingOwner = model.activeOwner; importMode = .restoreMerge; importing = true }
            Button("替换本机词库…") { replacing = true }.disabled(model.activeOwner != "anonymous")
            Divider()
            Label("导入与导出", systemImage: "square.and.arrow.up").font(.headline)
            Button("导入浏览器 JSON") { importingOwner = model.activeOwner; importMode = .firstMigration; importing = true }
            Button("导出兼容版 JSON…") { Task { await model.prepareExport(legacy: true) } }
            Button("中断的导入") { showingImportRecovery = true }
            Text("备份可能包含原句与网址。编辑过的学习例句仅保存在本机。").foregroundStyle(.secondary)
        }.disabled(model.busy).buttonStyle(.bordered)
    }

    @ViewBuilder private var activePage: some View {
        #if os(macOS)
        if settings {
            if let repository = model.repository {
                NativeSettingsView(repository: repository, account: model.account, showsDone: false, updates: updates,
                    backToVocabulary: { settings = false }, backups: AnyView(backupActions))
                    .navigationTitle("设置")
            } else {
                ProgressView("Opening settings…").frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        } else { navigation }
        #else
        navigation
        #endif
    }
    private var managedNavigation: some View {
        activePage
        #if os(macOS)
        .focusedSceneValue(\.rememberMeSettings, $settings)
        .dropDestination(for: URL.self) { urls, _ in model.acceptDroppedFiles(urls) }
        #endif
        .modifier(PaperSurface())
        .preferredColorScheme(appearance == "light" ? .light : appearance == "dark" ? .dark : nil)
        .task(id: model.search) {
            try? await Task.sleep(for: .milliseconds(200))
            if !Task.isCancelled { await model.reload() }
        }
        .onChange(of: model.selection) { Task { await model.select() } }
        .task(id: model.scopeID) { await studio.refresh(model) }
        .onChange(of: model.account != nil) { Task { await studio.refresh(model) } }
        .onChange(of: reviewing) {
            voice.stop()
            if !reviewing { Task { await studio.refresh(model) } }
        }
        .task(id: "\(connection.identity?.origin ?? "")|\(connection.identity?.userId ?? "")|\(connection.identity?.deviceId ?? "")|\(model.lookup != nil)") {
            guard let service = model.lookup else { return }
            if let provider = try? await connection.translationProvider() {
                await service.setChineseProvider(provider)
            } else {
                await service.setChineseProvider(nil)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .rememberMeVocabularyChanged).receive(on: RunLoop.main)) { _ in
            Task {
                await model.reload(); await studio.refresh(model)
                if let repository = model.repository { await ReminderSettings.shared.reschedule(repository) }
                await model.account?.localVocabularyChanged()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .rememberMeOpenReview).receive(on: RunLoop.main)) { _ in reviewing = true }
        .onReceive(NotificationCenter.default.publisher(for: .rememberMeReminderSelectionChanged).receive(on: RunLoop.main)) { _ in
            if let repository = model.repository { Task { await ReminderSettings.shared.reschedule(repository) } }
        }
        .onChange(of: model.account != nil) { model.account?.setForeground(scenePhase != .background, scene: sceneID) }
        .onAppear { model.account?.setForeground(scenePhase != .background, scene: sceneID) }
        .onDisappear { model.account?.setForeground(false, scene: sceneID) }
        .onChange(of: scenePhase) {
            model.account?.setForeground(scenePhase != .background, scene: sceneID)
            if scenePhase == .active {
                Task { await foregroundRefresh() }
            }
        }
    }
    private var presentedNavigation: some View {
        managedNavigation
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
            switch result {
            case .success(let url): model.startPreviewFile(url, mode: importMode, expectedOwner: importingOwner)
            case .failure(let error): model.error = error.localizedDescription
            }
        }
        .sheet(isPresented: Binding(get: { model.preview != nil }, set: { if !$0 { model.dismissPreview() } })) {
            ImportPreviewView(model: model)
        }
        .sheet(isPresented: Binding(get: { model.accountRestorePreview != nil || model.accountRestoreLoading }, set: { if !$0 { model.dismissAccountBackup() } })) {
            AccountBackupRestoreView(model: model)
        }
        .sheet(isPresented: $adding) {
            if let service = model.lookup {
                EntryEditor(original: nil, service: service, failureMessage: { model.error }) { word, definition, notes, original, kind in
                    let saved = await model.save(word: word, definition: definition, notes: notes, original: original, kind: kind, expectedOwner: addingOwner)
                    if saved { model.search = ""; studio.open(.library); studio.showingDetail = true }
                    return saved
                }
            }
        }
        .sheet(isPresented: $editing) {
            if let service = model.lookup, let original = model.detail {
                EntryEditor(original: original, service: service, failureMessage: { model.error }) { word, definition, notes, original, kind in
                    await model.save(word: word, definition: definition, notes: notes, original: original, kind: kind, expectedOwner: editingOwner)
                }
            }
        }
        .sheet(isPresented: $reviewing) {
            if let repository = model.repository { ReviewView(repository: repository).environmentObject(voice) }
        }
        #if os(macOS)
        .sheet(item: $screenshot) { session in
            ScreenshotSheet(model: model, session: session)
        }
        .onChange(of: model.scopeID) { screenshot = nil }
        #else
        .sheet(isPresented: $settings) {
            if let repository = model.repository { NativeSettingsView(repository: repository, account: model.account) }
        }
        #endif
    }
    public var body: some View {
        presentedNavigation
        .sheet(isPresented: $showingCaptures) { CaptureDraftsView(model: model) }
        .sheet(isPresented: $showingImportRecovery) { ImportRecoveryView(model: model) }
        .alert("替换本机词库？", isPresented: $replacing) {
            Button("取消", role: .cancel) {}
            Button("选择备份", role: .destructive) { importingOwner = model.activeOwner; importMode = .replaceAnonymous; importing = true }
        } message: { Text("选中的备份将替换本机词库，不影响云端账号。请先导出当前备份。") }
        .onChange(of: model.exportDocument != nil) {
            if model.exportDocument != nil { if model.exportLosses.isEmpty { exporting = true } else { exportWarning = true } }
        }
        .alert("兼容版导出会丢失部分新数据", isPresented: $exportWarning) {
            Button("取消", role: .cancel) { model.exportDocument = nil }
            Button("继续") { exporting = true }
        } message: { Text(model.exportLosses.joined(separator: "\n")) }
        .fileExporter(isPresented: $exporting, document: model.exportDocument, contentType: .json, defaultFilename: model.exportName) { result in
            model.exportDocument = nil
            switch result {
            case .success: model.status = "Backup exported · Store this file securely"
            case .failure(let error): model.error = error.localizedDescription
            }
        }
        .alert("操作未完成", isPresented: Binding(get: { model.error != nil }, set: { if !$0 { model.error = nil } })) {
            Button("OK") { model.error = nil }
        } message: { Text(model.error ?? "") }
        .onChange(of: model.activeOwner) {
            studio.reset(); voice.stop(); model.search = ""
            Task { await studio.refresh(model) }
            adding = false; editing = false; importing = false; exporting = false; reviewing = false
            replacing = false; showingCaptures = false; showingImportRecovery = false
        }
    }
}

func formatTimestamp(_ timestamp: Double) -> String {
    guard timestamp.isFinite, timestamp >= 0, timestamp <= 8_640_000_000_000_000 else { return "Time outside display range" }
    return Date(timeIntervalSince1970: timestamp / 1000).formatted(date: .complete, time: .complete)
}

struct DefinitionText: View {
    let definition: JSONValue
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let phonetic = definition["phonetic"]?.text { Text(verbatim: phonetic).foregroundStyle(Color.primary.opacity(0.8)) }
            if definition["source"]?.text == "wordnet" { Text("本机英文词典 · WordNet").font(.caption).foregroundStyle(Color.primary.opacity(0.8)) }
            if let text = definition["translation"]?["text"]?.text { Text(verbatim: text) }
            if definition["translation"]?["source"]?.text == "magpie" { Text("在线翻译 · Magpie").font(.caption).foregroundStyle(Color.primary.opacity(0.8)) }
            else if definition["translation"]?["source"]?.text == "hermes" { Text("在线翻译 · Hermes").font(.caption).foregroundStyle(Color.primary.opacity(0.8)) }
            let meanings = definition["meanings"]?.items ?? []
            if meanings.isEmpty && definition["translation"] == nil { Text("还没有保存释义。").foregroundStyle(Color.primary.opacity(0.8)) }
            ForEach(Array(meanings.enumerated()), id: \.offset) { _, meaning in
                if let part = meaning["partOfSpeech"]?.text { Text(verbatim: part).font(.caption).foregroundStyle(Color.primary.opacity(0.8)) }
                ForEach(Array((meaning["definitions"]?.items ?? []).enumerated()), id: \.offset) { _, item in
                    if let text = item["definition"]?.text { Text(verbatim: text).textSelection(.enabled) }
                    if let example = item["example"]?.text { Text(verbatim: example).font(.callout).foregroundStyle(Color.primary.opacity(0.8)).textSelection(.enabled) }
                }
            }
        }
    }
}
