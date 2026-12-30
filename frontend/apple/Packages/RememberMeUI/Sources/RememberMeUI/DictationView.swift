import SwiftUI
import RememberMeCore

struct SpellingRound {
    let words: [StudyWord]
    private(set) var index = 0
    private(set) var retry: [StudyWord] = []
    private(set) var checked = false
    private(set) var correct = false
    var hint = false
    var current: StudyWord? { words.indices.contains(index) ? words[index] : nil }

    mutating func check(_ typed: String) {
        guard let word = current, !checked else { return }
        correct = Self.normalize(typed) == Self.normalize(word.word)
        checked = true
        if !correct || hint { retry.append(word) }
    }

    mutating func advance() {
        guard checked else { return }
        index += 1; checked = false; correct = false; hint = false
    }

    static func normalize(_ string: String) -> String {
        string.lowercased().replacingOccurrences(of: "’", with: "'")
            .split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }
}

struct SoundBars: View {
    @Environment(\.colorScheme) var scheme
    var emphasis: Bool = false
    var body: some View {
        Canvas { context, size in
            let count = max(20, Int(size.width / 6))
            let step = size.width / Double(count)
            let peaks = [0.13, 0.24, 0.36, 0.47, 0.59, 0.71, 0.84]
            for n in 0..<count {
                let x = Double(n) / Double(count)
                let volume = peaks.enumerated().reduce(0.0) { sum, term in
                    sum + exp(-pow((x - term.element) * 26, 2)) * [0.41,0.72,0.48,1,0.52,0.75,0.44][term.offset]
                }
                let h = max(3, size.height * volume * (0.55 + 0.44 * pow(sin(Double(n) * 27), 2)))
                let rect = CGRect(x: step * Double(n), y: (size.height - h) / 2, width: step * 0.59, height: h)
                let active = emphasis ? (0.32...0.64).contains(x) : x < 0.54
                let tint = scheme == .dark ? Color(red: 0.79, green: 0.75, blue: 1) : Color(red: 0.22, green: 0.21, blue: 0.35)
                context.fill(Path(roundedRect: rect, cornerRadius: 2), with: .color(tint.opacity(active ? 1 : 0.45)))
            }
        }.accessibilityHidden(true)
    }
}

struct AudioControls: View {
    @EnvironmentObject var voice: ReaderVoice
    @Environment(\.colorScheme) var scheme
    let text: String
    var context: String = ""
    @State private var slow = false
    var body: some View {
        HStack(spacing: 24) {
            Button(slow ? "0.75 ×" : "1.0 ×") { slow.toggle() }
                .font(.code(14)).frame(width: 66)
                .accessibilityLabel("朗读速度")
            Button { voice.play(text, rate: slow ? 0.75 : 1) } label: {
                Image(systemName: "play.fill").font(.title2).frame(width: 62, height: 62)
                    .background(Circle().fill(Paper(scheme: scheme).solid))
                    .foregroundStyle(Paper(scheme: scheme).page)
            }.accessibilityLabel("播放").keyboardShortcut("p", modifiers: .command)
            Button { voice.play(context, rate: slow ? 0.75 : 1) } label: {
                Label("整句", systemImage: "speaker.wave.2")
            }.disabled(context.isEmpty).frame(minWidth: 66).keyboardShortcut("r", modifiers: .option)
        }.buttonStyle(.plain)
    }
}

struct DictationView: View {
    @State private var round: SpellingRound
    private let original: [StudyWord]
    let example: Bool
    @State private var answer = ""
    @State private var copy = false
    @FocusState private var typing: Bool
    @EnvironmentObject var voice: ReaderVoice
    @Environment(\.colorScheme) private var scheme
    @Environment(\.dynamicTypeSize) private var size

    init(words: [StudyWord]) {
        example = words.isEmpty
        original = words.isEmpty ? StudyWord.starters : words
        _round = State(initialValue: SpellingRound(words: original))
    }
    private var paper: Paper { Paper(scheme: scheme) }
    private func submit() {
        if round.checked {
            round.advance(); answer = ""; typing = true
        } else { round.check(answer) }
    }
    private var playlist: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                Text(example ? "示例词单" : "本轮词单").font(.title3.bold()).padding(.bottom, 12)
                ForEach(Array(round.words.enumerated()), id: \.offset) { index, item in
                    let active = index == round.index
                    HStack(spacing: 12) {
                        Text(String(format: "%02d", index + 1)).font(.code(13))
                        VStack(alignment: .leading, spacing: 5) {
                            if index < round.index || (active && (round.checked || copy)) {
                                Text(verbatim: item.word).font(.code(16))
                            } else { Text(active ? "正在听写" : "待练习") }
                            Text(item.sentence.isEmpty ? "单词" : "附有例句").font(.caption).foregroundStyle(paper.secondary)
                        }
                        Spacer()
                        Image(systemName: active ? "waveform" : index < round.index ? "checkmark" : "headphones")
                    }.padding(12).background(active ? paper.blue.opacity(0.13) : .clear, in: RoundedRectangle(cornerRadius: 10))
                }
                #if os(macOS)
                Divider()
                Text("⌘ P   重听单词\n⌥ R   听完整句\n↵     检查或继续").font(.code(13)).lineSpacing(7).foregroundStyle(paper.secondary)
                #endif
            }.padding(22)
        }.frame(width: 248).background(paper.sidebar)
    }

    private func question(_ item: StudyWord, wide: Bool) -> some View {
        VStack(spacing: wide ? 25 : 18) {
            Picker("模式", selection: $copy) {
                Text("模糊听写").tag(false)
                Text("看词跟写").tag(true)
            }.labelsHidden().pickerStyle(.segmented).frame(maxWidth: 225).disabled(round.checked)
            Text("\(round.index + 1) / \(round.words.count)").font(.code(14)).foregroundStyle(paper.secondary)
            Text(copy ? "看一看，跟着拼写" : "听一听，拼出这个词").font(.journal(wide ? 32 : 24))
            if copy {
                Text(verbatim: item.word).font(.code(36)).textSelection(.enabled)
            } else {
                SoundBars().frame(height: wide ? 110 : 86)
            }
            AudioControls(text: item.word, context: item.sentence)
            VStack(spacing: 8) {
                TextField("输入你听到的单词", text: $answer)
                    .textFieldStyle(.plain).font(.code(wide ? 26 : 20))
                    .focused($typing).multilineTextAlignment(.center).autocorrectionDisabled()
                    #if os(iOS)
                    .textInputAutocapitalization(.never).keyboardType(.asciiCapable)
                    #endif
                    .onSubmit { if !answer.trimmingCharacters(in: .whitespaces).isEmpty || round.checked { submit() } }
                    .disabled(round.checked).accessibilityIdentifier("dictation-input")
                Rectangle().fill(paper.blue).frame(height: 1.5)
            }.frame(maxWidth: 480)
            if round.checked {
                Label(round.correct ? "拼对了" : "参考拼写", systemImage: round.correct ? "checkmark.circle" : "pencil")
                Text(verbatim: item.word).font(.code(23))
                if !item.meaning.isEmpty { Text(verbatim: item.meaning) }
                if !item.sentence.isEmpty { Text(verbatim: item.sentence).font(.body.italic()) }
                Button(round.index + 1 == round.words.count ? "查看小结" : "下一个", action: submit)
                    .buttonStyle(InkButton()).keyboardShortcut(.defaultAction)
            } else {
                if round.hint {
                    Text(verbatim: "\(item.word.prefix(1))…　\(item.meaning)").foregroundStyle(paper.blue)
                } else {
                    Button("提示首字母", systemImage: "lightbulb") { round.hint = true }.buttonStyle(.plain)
                }
                HStack {
                    Button("看答案") { round.hint = true; round.check("") }.buttonStyle(InkButton(primary: false))
                    Button("检查拼写", action: submit).buttonStyle(InkButton())
                        .disabled(answer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            Text("自由练习不会改变复习日期和遗忘次数").font(.caption).foregroundStyle(paper.secondary)
        }.multilineTextAlignment(.center).frame(maxWidth: 740)
            .task(id: round.index) { typing = true }
    }
    private var summary: some View {
        VStack(spacing: 19) {
            Sketch(.cat).frame(width: 190)
            Text("听完了 \(round.words.count) 个词").font(.journal())
            Text("独立拼对 \(round.words.count - round.retry.count) 个，待巩固 \(round.retry.count) 个")
            ForEach(round.retry) { word in
                HStack { Text(verbatim: word.word).font(.code()); Pronounce(text: word.word) }
            }
            if !round.retry.isEmpty {
                Button("只练待巩固的词") { round = .init(words: round.retry) }.buttonStyle(InkButton())
            }
            Button("再练本组") { round = .init(words: original) }.buttonStyle(InkButton(primary: false))
        }
    }
    var body: some View {
        GeometryReader { box in
            let wide = box.size.width >= 820 && !size.isAccessibilitySize
            HStack(spacing: 0) {
                ScrollView {
                    Group {
                        if let item = round.current { question(item, wide: wide) }
                        else { summary }
                    }.padding(wide ? 38 : 18)
                        .frame(maxWidth: .infinity, minHeight: box.size.height)
                }
                if wide { Divider(); playlist }
            }
        }
        .onDisappear { voice.stop() }
    }
}
