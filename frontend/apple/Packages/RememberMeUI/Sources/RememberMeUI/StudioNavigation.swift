import SwiftUI
import RememberMeCore

@MainActor final class Studio: ObservableObject {
    @Published var page = StudioPage.today
    @Published var practice: [StudyWord] = []
    @Published var lesson: SavedLesson?
    @Published var readingIndex = 0
    @Published var sceneIndex = 0
    @Published var due = 0
    @Published var available = 0
    @Published var total = 0
    @Published var recent: [StudyWord] = []
    @Published var quiz: [SenseExercise.Example] = []
    @Published var showingDetail = false
    @Published var visit = UUID()

    func open(_ destination: StudioPage, words: [StudyWord] = [], lesson: SavedLesson? = nil) {
        self.lesson = lesson
        practice = words
        readingIndex = 0
        showingDetail = false
        page = destination
        visit = UUID()
    }

    func reset() {
        recent = []; quiz = []; due = 0; available = 0; total = 0
        open(.today)
    }

    func refresh(_ model: VocabularyModel) async {
        let scope = model.scopeID
        guard let repo = model.repository else { return }
        do {
            let total = try await repo.entryCount()
            let queue = try await repo.reviewQueue()
            let latest = try await repo.entries(sort: .updated, limit: 100)
            var result: [StudyWord] = []
            for var entry in latest.prefix(8) {
                try Task.checkCancellation()
                entry.history = try await repo.studyHistory(entry)
                result.append(StudyWord(entry))
            }
            guard scope == model.scopeID, !Task.isCancelled else { return }
            self.due = queue.dueCount
            self.available = max(queue.dueCount, queue.entries.count)
            self.total = total; self.recent = result
            self.quiz = SenseExercise.questions(for: latest)
        } catch is CancellationError { }
        catch { if scope == model.scopeID { model.error = error.localizedDescription } }
    }
}

struct StudioSidebar: View {
    @ObservedObject var studio: Studio
    @Binding var settings: Bool
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let paper = Paper(scheme: scheme)
        VStack(alignment: .leading, spacing: 8) {
            ScrollView {
                VStack(alignment: .leading, spacing: 5) {
                    ForEach(StudioPage.allCases) { item in
                        if item == .dictate {
                            Divider().padding(.vertical, 12)
                            Text("练习").font(.callout).foregroundStyle(paper.secondary).padding(.horizontal, 12).padding(.bottom, 6)
                        }
                        Button {
                            studio.open(item)
                        } label: {
                            HStack(spacing: 13) {
                                Image(systemName: item.symbol).frame(width: 20)
                                Text(item.rawValue)
                                Spacer()
                                if item == .today && studio.available > 0 {
                                    Text("\(studio.available)").font(.code(13))
                                }
                            }.frame(minHeight: 24).padding(.vertical, 9).padding(.horizontal, 13)
                                .background(studio.page == item ? paper.selection : .clear, in: RoundedRectangle(cornerRadius: 10))
                                .contentShape(Rectangle())
                        }.accessibilityIdentifier("studio-\(item.id)")
                            .accessibilityAddTraits(studio.page == item ? .isSelected : [])
                    }
                }
            }
            Divider()
            Button { settings = true } label: {
                Label("设置", systemImage: "gearshape")
                    .padding(12).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            }.accessibilityIdentifier("open-settings")
        }.buttonStyle(.plain).font(.system(size: 16))
            .padding(.horizontal, 12).padding(.vertical, 16)
            .frame(width: 210).foregroundStyle(paper.ink)
            .background(paper.sidebar.ignoresSafeArea())
    }
}

struct TodayView: View {
    @ObservedObject var studio: Studio
    var review: () -> Void
    var add: () -> Void
    @Environment(\.colorScheme) var scheme
    @Environment(\.dynamicTypeSize) var typeSize
    private var callout: some View {
        VStack(alignment: .leading, spacing: 13) {
            if studio.total == 0 {
                Text("从第一个词开始").font(.journal(33))
                Text("也可以先用示例练习。").foregroundStyle(.secondary)
                Button(action: add) { Label("添加单词", systemImage: "plus") }
                    .buttonStyle(InkButton()).accessibilityIdentifier("home-add")
            } else {
                Text(studio.available == 0 ? "今天练完了" : "还剩 \(studio.available) 个词").font(.journal(36))
                Text(studio.due > 0 ? "\(studio.due) 个到期词，先从原句想起" : studio.available > 0 ? "从收藏的新词开始" : "可以自由听写或重读摘录")
                    .foregroundStyle(Paper(scheme: scheme).secondary)
                Button(action: studio.available > 0 ? review : { studio.open(.dictate) }) {
                    Label(studio.available > 0 ? "开始复习" : "去听写", systemImage: "play.fill")
                }.buttonStyle(InkButton()).accessibilityIdentifier("start-today")
            }
        }
    }

    private func exercise(_ section: StudioPage, _ art: Sketch.Subject, _ subtitle: String, _ hint: String) -> some View {
        Button { studio.open(section) } label: {
            HStack(spacing: 17) {
                Sketch(art).frame(width: 74).background(Paper(scheme: scheme).page)
                VStack(alignment: .leading, spacing: 5) {
                    Text(section.rawValue).font(.title3.weight(.semibold))
                    Text(subtitle).foregroundStyle(Paper(scheme: scheme).secondary)
                }
                Spacer()
                if !typeSize.isAccessibilitySize {
                    Text(hint).font(.callout).foregroundStyle(.secondary)
                }
                Image(systemName: "chevron.right").font(.caption)
            }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
        }.buttonStyle(.plain)
    }

    var body: some View {
        GeometryReader { box in
            let compact = box.size.width < 660 || typeSize.isAccessibilitySize
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline, spacing: 15) {
                        Text("今天").font(.journal(35))
                        Text(Date.now, format: .dateTime.month().day().weekday(.wide))
                            .environment(\.locale, Locale(identifier: "zh_CN")).foregroundStyle(.secondary)
                        Spacer()
                        if !compact {
                            ForEach(0..<7, id: \.self) { i in
                                let today = (Calendar.current.component(.weekday, from: Date()) + 5) % 7 == i
                                Text(["一","二","三","四","五","六","日"][i]).padding(.bottom, 4)
                                    .foregroundStyle(today ? .primary : .secondary)
                                    .overlay(alignment: .bottom) { if today { Capsule().fill(Paper(scheme: scheme).blue).frame(height: 3) } }
                            }
                        }
                    }
                    if compact {
                        Sketch(.room).frame(maxWidth: 490)
                        callout.padding(.vertical, 15)
                    } else {
                        HStack(spacing: 0) {
                            callout.frame(width: 245, alignment: .leading)
                            Sketch(.room).frame(maxWidth: .infinity).scaleEffect(1.07, anchor: .trailing)
                        }.padding(.vertical, 12)
                    }
                    Text("接着练").font(.title2.bold()).padding(.top, 16).padding(.bottom, 8)
                    exercise(.dictate, .microphone, studio.recent.isEmpty ? "示例词单" : "最近保存的 \(studio.recent.count) 个词", "3 分钟")
                    Divider()
                    exercise(.reading, .books, "The Art of Stillness", "5 分钟")
                    Divider()
                    exercise(.conversation, .coffee, "在咖啡馆点单", "2 分钟")
                }.frame(maxWidth: 940).padding(compact ? 20 : 35).frame(maxWidth: .infinity)
            }
        }
    }
}
