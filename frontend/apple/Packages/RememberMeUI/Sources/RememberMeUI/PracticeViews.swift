import SwiftUI
import RememberMeCore

struct SentenceDrill: Equatable {
    let text: String
    let segment: String
    let note: String

    init(_ text: String, _ segment: String, _ note: String) {
        self.text = text; self.segment = segment; self.note = note
    }
    init(sentence: String) {
        let words = sentence.split(whereSeparator: \.isWhitespace)
        let weak = words.firstIndex(where: { ["a","an","of","for","to","the","and"].contains($0.lowercased()) })
        let middle = weak ?? words.count / 2
        let first = max(0, middle - 1)
        self.init(sentence, words.dropFirst(first).prefix(3).joined(separator: " "), "重听标出的几个词，留意词与词之间的衔接。")
    }
    static let examples = [
        SentenceDrill("Could you give me a hand?", "me a hand", "这里的 a 读作 /ə/，和前面的 me 连在一起。"),
        SentenceDrill("It'll only take a minute.", "take a minute", "仔细听 take 和 minute 中间很轻的 a。"),
        SentenceDrill("I was waiting for a friend.", "for a friend", "试着连读 for a，重音落在 friend 上。"),
        SentenceDrill("Would you like that hot or iced?", "hot or iced", "对比两个选项时，留意中间的 or。")
    ]
    static func tokens(_ string: String) -> [String] {
        SpellingRound.normalize(string).split { !$0.isLetter && !$0.isNumber && $0 != "'" }.map(String.init)
    }
    func matches(_ answer: String) -> Bool { Self.tokens(text) == Self.tokens(answer) }
}

struct RewriteView: View {
    var words: [StudyWord]
    @State private var index = 0
    @State private var answer = ""
    @State private var checked = false
    @State private var part = false
    @EnvironmentObject var voice: ReaderVoice
    @Environment(\.colorScheme) var scheme
    var body: some View {
        let sentences = words.map(\.sentence).filter { !SentenceDrill.tokens($0).isEmpty }.map(SentenceDrill.init(sentence:))
        let drills = sentences.isEmpty ? SentenceDrill.examples : sentences
        let drill = drills[index % drills.count]
        JournalPage("轻音复写") {
            HStack {
                Sketch(.microphone).frame(width: 70)
                VStack(alignment: .leading) {
                    Text(sentences.isEmpty ? "日常对话 · 示例" : "保存的句子").font(.headline)
                    Text("\(index + 1) / \(drills.count)").font(.code(14))
                }
                Spacer()
            }
            Divider()
            Picker("重听范围", selection: $part) {
                Text("整句").tag(false); Text("分段").tag(true)
            }.pickerStyle(.segmented).frame(maxWidth: 210)
            if checked {
                Text("你的复写").foregroundStyle(.secondary)
                Text(verbatim: answer.isEmpty ? "未填写" : answer).font(.code(18))
                Label(drill.matches(answer) ? "写对了" : "对照原句", systemImage: drill.matches(answer) ? "checkmark.circle" : "text.magnifyingglass")
                Text(highlighted(drill.text, word: drill.segment, paper: Paper(scheme: scheme)))
                    .font(.title2).lineSpacing(6).textSelection(.enabled)
                Text(drill.note).foregroundStyle(.secondary)
            } else {
                Text(part ? "重听片段，补完整句" : "听完后，试着写出整句").font(.title2.bold())
                TextField("输入英文句子", text: $answer, axis: .vertical).lineLimit(2...6)
                    .font(.code(18)).textFieldStyle(.plain).autocorrectionDisabled()
                    .padding().background(.quaternary, in: RoundedRectangle(cornerRadius: 12))
            }
            SoundBars(emphasis: part).frame(height: 72)
            AudioControls(text: part ? drill.segment : drill.text, context: drill.text).frame(maxWidth: .infinity)
            HStack {
                if checked {
                    Button("再写一次") { reset() }.buttonStyle(InkButton(primary: false))
                    Button(index + 1 == drills.count ? "再练本组" : "下一句") {
                        index = (index + 1) % drills.count; reset()
                    }.buttonStyle(InkButton())
                } else {
                    Button("核对原句") { checked = true }.buttonStyle(InkButton())
                }
            }
        }.onDisappear { voice.stop() }
    }
    private func reset() { voice.stop(); checked = false; answer = ""; part = false }
}

func highlighted(_ text: String, word: String, paper: Paper) -> AttributedString {
    var result = AttributedString(text)
    if !word.isEmpty, let range = result.range(of: word, options: [.caseInsensitive, .literal]) {
        result[range].backgroundColor = paper.highlight
    }
    return result
}

struct SenseExercise: View {
    struct Example {
        let word: String
        let context: String
        let options: [String]
        let answer: Int
        var art: [Sketch.Subject] = []
    }
    static let samples = [
        Example(word: "pitch", context: "She gave a brilliant pitch to the investors.", options: ["球场","推介","音高"], answer: 1, art: [.stadium, .easel, .fork]),
        Example(word: "still", context: "The heron stood perfectly still.", options: ["静止的","仍然","蒸馏器"], answer: 0),
        Example(word: "charge", context: "They charge extra for a window seat.", options: ["充电","指控","收费"], answer: 2),
        Example(word: "calf", context: "The calf stays close to its mother.", options: ["小腿肚","幼鲸"], answer: 1)
    ]
    // Only use an example paired with an actual dictionary sense. Never infer a
    // correct meaning from the order of a word's saved encounters.
    static func questions(for entries: [VocabularyEntry]) -> [Example] {
        var questions: [Example] = []
        for entry in entries {
            let senses = entry.definition.studySenses
            for (definition, sentence) in senses where !sentence.isEmpty && ReviewCardContent.containsWord(entry.word, in: sentence) {
                var options = [definition]
                for (other, _) in senses where !options.contains(other) && !other.isEmpty {
                    options.append(other)
                    if options.count == 3 { break }
                }
                guard options.count > 1 else { continue }
                let answer = questions.count % options.count
                options.swapAt(0, answer)
                questions.append(Example(word: entry.word, context: sentence, options: options, answer: answer))
                if questions.count == 20 { return questions }
            }
        }
        return questions
    }

    var extra: [Example] = []
    @State private var showSamples = false
    @State private var index = 0
    @State private var choice: Int?
    @State private var checked = false
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let items = extra.isEmpty || showSamples ? Self.samples : extra
        let card = items[index % items.count]
        let palette = Paper(scheme: scheme)
        JournalPage("一词多义") {
            HStack {
                if extra.isEmpty {
                    Text("示例练习").foregroundStyle(.secondary)
                } else {
                    Picker("来源", selection: $showSamples) {
                        Text("词库例句").tag(false); Text("示例练习").tag(true)
                    }.pickerStyle(.segmented).frame(maxWidth: 230)
                        .onChange(of: showSamples) { index = 0; choice = nil; checked = false }
                }
                Spacer()
                Text("\(index + 1) / \(items.count)").font(.code(15))
            }
            VStack(spacing: 18) {
                HStack { Text(verbatim: card.word).font(.code(42)); Pronounce(text: card.word) }
                Text("听一听，选出这句话里的意思。").foregroundStyle(palette.secondary)
                HStack {
                    Pronounce(text: card.context)
                    Text(highlighted(card.context, word: card.word, paper: palette)).font(.title2)
                }
            }.frame(maxWidth: .infinity).padding(.vertical, 16)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: card.art.isEmpty ? 230 : 148), spacing: 16)], spacing: 16) {
                ForEach(card.options.indices, id: \.self) { i in
                    Button {
                        choice = i; checked = false
                    } label: {
                        VStack(spacing: 13) {
                            if card.art.indices.contains(i) { Sketch(card.art[i]).frame(maxHeight: 196) }
                            HStack {
                                Text("\(i + 1)").font(.code(14)).foregroundStyle(.secondary)
                                Text(verbatim: card.options[i])
                            }
                        }.padding(14).frame(maxWidth: .infinity, minHeight: 88)
                        .background(choice == i ? palette.blue.opacity(0.15) : palette.sidebar, in: RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(choice == i ? palette.blue : palette.selection))
                    }.buttonStyle(.plain).accessibilityAddTraits(choice == i ? .isSelected : [])
                }
            }
            if checked {
                Text((choice == card.answer ? "答对了！" : "这句的意思是 ") + card.options[card.answer])
            }
            Button(checked ? "下一句" : "确认选择") {
                if checked { index = (index + 1) % items.count; choice = nil }
                checked.toggle()
            }.buttonStyle(InkButton()).disabled(choice == nil)
        }
    }
}

struct DialogueView: View {
    struct Scene {
        let name: String, role: String, prompt: String, task: String, answer: String, focus: String, tip: String
        let art: Sketch.Subject
    }
    static let scenes = [
        Scene(name: "咖啡馆", role: "Eli · 咖啡师", prompt: "Would you like that hot or iced?", task: "想要冰的，把牛奶换成燕麦奶。", answer: "Iced, please. Could I get oat milk instead?", focus: "oat milk", tip: "用 instead 放在句尾，表示换成另一种选择。", art: .cafe),
        Scene(name: "团队沟通", role: "Jo · 产品经理", prompt: "We found a bug. Should we still launch tomorrow?", task: "用 rollout 建议把上线推迟到周五。", answer: "Let’s postpone the rollout until Friday.", focus: "rollout", tip: "postpone … until … 表示把一件事推迟到某个时间。rollout 是名词，roll out 是动词短语。", art: .office),
        Scene(name: "湖边散步", role: "Sam · 同行的朋友", prompt: "How did you get so close to the heron?", task: "告诉朋友，你在湖边一动不动地站了很久。", answer: "I stood still by the lake for a long time.", focus: "still", tip: "stand still 表示站着不动。描述过去用 stood。", art: .heron)
    ]
    @ObservedObject var studio: Studio
    @State private var answer = ""
    @State private var hint = false
    @State private var checked = false
    @Environment(\.colorScheme) private var scheme
    @EnvironmentObject var voice: ReaderVoice
    var body: some View {
        let scene = Self.scenes[studio.sceneIndex]
        JournalPage("情景表达") {
            Picker("场景", selection: $studio.sceneIndex) {
                ForEach(Self.scenes.indices, id: \.self) { i in Text(Self.scenes[i].name).tag(i) }
            }.pickerStyle(.segmented)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 30) {
                    Sketch(scene.art).frame(width: 350)
                    prompt(scene).frame(minWidth: 260)
                }
                VStack(alignment: .leading, spacing: 20) {
                    Sketch(scene.art).frame(maxWidth: 310); prompt(scene)
                }
            }
            Divider()
            Text(scene.task).font(.title3.weight(.medium))
            TextField("用英文回复", text: $answer, axis: .vertical)
                .lineLimit(2...6).font(.code(18)).autocorrectionDisabled()
                .textFieldStyle(.plain).padding().background(.quaternary, in: RoundedRectangle(cornerRadius: 12))
                .onChange(of: answer) { checked = false }
            if checked {
                Label(SentenceDrill.tokens(answer) == SentenceDrill.tokens(scene.answer) ? "与参考句一致" : "参考表达 · 也可以有其他说法", systemImage: "text.bubble")
                HStack {
                    Text(highlighted(scene.answer, word: scene.focus, paper: Paper(scheme: scheme))).font(.title3)
                    Pronounce(text: scene.answer)
                }
                Text(scene.tip)
                Button("换个场景") { studio.sceneIndex = (studio.sceneIndex + 1) % Self.scenes.count }.buttonStyle(InkButton())
            } else {
                if hint {
                    Text(scene.focus).font(.code())
                    Text(scene.tip)
                }
                HStack {
                    Button("提示搭配") { hint.toggle() }.buttonStyle(InkButton(primary: false))
                    Button("对照表达") { checked = true }.buttonStyle(InkButton())
                        .disabled(SentenceDrill.tokens(answer).isEmpty)
                }
            }
            Text("模拟对话 · 只在本机对照，不发送消息").font(.caption).foregroundStyle(.secondary)
        }.onChange(of: studio.sceneIndex) { voice.stop(); answer = ""; hint = false; checked = false }
    }

    private func prompt(_ scene: Scene) -> some View {
        VStack(alignment: .leading, spacing: 13) {
            Text(scene.role).foregroundStyle(.secondary)
            Text(scene.prompt).font(.title2)
            HStack {
                Pronounce(text: scene.prompt)
                Button("听写这句") {
                    studio.open(.rewrite, words: [StudyWord(scene.focus, "", scene.prompt)])
                }
            }
        }
    }
}
