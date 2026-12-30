import SwiftUI
import CoreText
import ImageIO
import AVFoundation
import RememberMeCore

struct Paper {
    let scheme: ColorScheme
    var dark: Bool { scheme == .dark }
    var page: Color { dark ? Color(rgb: 0x242527) : Color(rgb: 0xFDFBF8) }
    var sidebar: Color { dark ? Color(rgb: 0x1F2022) : Color(rgb: 0xF6F3EF) }
    var ink: Color { dark ? Color(rgb: 0xF2EDE4) : Color(rgb: 0x332F2B) }
    var secondary: Color { dark ? Color(rgb: 0xBFBAB2) : Color(rgb: 0x6E6761) }
    var selection: Color { dark ? Color(rgb: 0x3D3E40) : Color(rgb: 0xEBE7E0) }
    var blue: Color { dark ? Color(rgb: 0xA4C4EB) : Color(rgb: 0x41679A) }
    var solid: Color { dark ? Color(rgb: 0xEDD39B) : Color(rgb: 0x393532) }
    var highlight: Color { dark ? Color(rgb: 0x695328) : Color(rgb: 0xFCE3A0) }

    static let register: Void = {
        if let url = Bundle.module.url(forResource: "FiraCode-Regular", withExtension: "ttf") {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }()
}

private extension Color {
    init(rgb: UInt32) {
        self.init(red: Double(rgb >> 16) / 255, green: Double(rgb >> 8 & 255) / 255, blue: Double(rgb & 255) / 255)
    }
}

extension Font {
    static func code(_ size: CGFloat = 17) -> Font {
        _ = Paper.register
        return .custom("FiraCode-Regular", size: size, relativeTo: .body)
    }
    static func journal(_ size: CGFloat = 32) -> Font {
        .custom("Songti SC Bold", size: size, relativeTo: .title)
    }
}

struct InkButton: ButtonStyle {
    var primary = true
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        let p = Paper(scheme: scheme)
        configuration.label.font(.body.weight(.medium))
            .padding(.vertical, 10).padding(.horizontal, 17)
            .foregroundStyle(primary ? p.page : p.ink)
            .background(primary ? p.solid : p.sidebar, in: RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(p.secondary.opacity(primary ? 0 : 0.25)))
            .contentShape(Rectangle()).opacity(!enabled ? 0.42 : configuration.isPressed ? 0.7 : 1)
    }
}

@MainActor enum JournalImages {
    private static var images: [String: CGImage] = [:]
    static func image(named name: String) -> Image {
        if let raster = images[name] { return Image(decorative: raster, scale: 2) }
        guard let url = Bundle.module.url(forResource: name, withExtension: "png", subdirectory: "Artwork"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let raster = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
            return Image(systemName: "book")
        }
        images[name] = raster
        return Image(decorative: raster, scale: 2)
    }
}

struct Sketch: View {
    enum Subject: Int {
        case microphone, books, coffee, stadium, easel, fork, cat, plane, plant
        case cafe, heron, office, whale, room
    }
    let subject: Subject
    init(_ subject: Subject) { self.subject = subject }
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let hero = subject == .room
        let scene = subject.rawValue >= 9
        let dark = scheme == .dark
        let columns = hero ? 1 : scene ? 2 : 3
        let index = hero ? 0 : subject.rawValue % 9
        let name = hero ? (dark ? "night" : "day") : (scene ? "scenes" : "objects")
        Color.clear.aspectRatio(hero ? 2 : scene ? 1.5 : 1, contentMode: .fit)
            .overlay {
                GeometryReader { box in
                    let image = JournalImages.image(named: name)
                        .resizable()
                        .frame(width: box.size.width * CGFloat(columns), height: box.size.height * CGFloat(columns))
                        .offset(x: -CGFloat(index % columns) * box.size.width, y: -CGFloat(index / columns) * box.size.height)
                    if dark && !hero {
                        image.contrast(1.08).colorInvert().hueRotation(.degrees(180)).saturation(0.85)
                    } else { image }
                }
            }
            .clipped().blendMode(dark ? .screen : .multiply)
            .accessibilityHidden(true).allowsHitTesting(false)
    }
}

struct PaperSurface: ViewModifier {
    @Environment(\.colorScheme) var scheme
    func body(content: Content) -> some View {
        content.background(Paper(scheme: scheme).page.ignoresSafeArea())
            .tint(Paper(scheme: scheme).blue)
    }
}

struct JournalPage<Content: View>: View {
    let title: String
    @ViewBuilder let content: () -> Content
    init(_ title: String, @ViewBuilder content: @escaping () -> Content) {
        self.title = title; self.content = content
    }
    var body: some View {
        GeometryReader { g in
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    if !title.isEmpty { Text(title).font(.journal()).accessibilityAddTraits(.isHeader) }
                    content()
                }.frame(maxWidth: 920, alignment: .leading)
                .padding(.horizontal, g.size.width > 720 ? 42 : 20)
                .padding(.vertical, g.size.width > 600 ? 28 : 18)
                .frame(maxWidth: .infinity)
            }
        }
    }
}

@MainActor final class ReaderVoice: ObservableObject {
    private let speaker = AVSpeechSynthesizer()
    func play(_ text: String, rate: Double = 1) {
        stop()
        let utterance = AVSpeechUtterance(string: String(text.prefix(1800)))
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate * Float(rate)
        speaker.speak(utterance)
    }
    func stop() { speaker.stopSpeaking(at: .immediate) }
}

struct Pronounce: View {
    @EnvironmentObject private var voice: ReaderVoice
    var text: String
    var body: some View {
        Button { voice.play(text) } label: {
            Image(systemName: "speaker.wave.2").frame(minWidth: 30, minHeight: 32)
        }.buttonStyle(.plain).accessibilityLabel("朗读")
    }
}

enum StudioPage: String, CaseIterable, Identifiable {
    case today = "今天", library = "我的词库", sources = "浏览器摘录"
    case dictate = "单词听写", reading = "原文精读", senses = "一词多义"
    case rewrite = "轻音复写", conversation = "情景表达"
    var id: Self { self }
    var symbol: String {
        switch self {
        case .today: "calendar"
        case .library: "books.vertical"
        case .sources: "globe"
        case .dictate: "waveform"
        case .reading: "book"
        case .senses: "square.3.layers.3d"
        case .rewrite: "pencil.line"
        case .conversation: "bubble.left"
        }
    }
}

struct StudyWord: Identifiable, Equatable {
    var id: String
    var word: String
    var meaning: String
    var sentence: String
    var url = ""
    init(_ word: String, _ meaning: String, _ sentence: String) {
        self.id = word; self.word = word; self.meaning = meaning; self.sentence = sentence
    }
    init(_ entry: VocabularyEntry, record: Encounter? = nil) {
        id = entry.id; word = entry.word
        if let link = record?.navigableURL, link.user == nil { url = link.absoluteString }
        meaning = record.flatMap { $0.definition.shortMeaning } ?? entry.definition.shortMeaning ?? ""
        sentence = record?.context ?? entry.history.first(where: { ReviewCardContent.containsWord(entry.word, in: $0.context) })?.context ?? entry.definition.studyExamples.first ?? ""
    }
    static let starters = [
        StudyWord("companion", "同伴，旅伴", "She was my only companion on the long walk home."),
        StudyWord("rollout", "新产品或功能的推出", "The rollout starts on Friday."),
        StudyWord("still", "静止的", "The heron stood perfectly still."),
        StudyWord("meanwhile", "与此同时", "Meanwhile, I packed my bag.")
    ]
}

extension JSONValue {
    var studySenses: [(String, String)] {
        (self["meanings"]?.items ?? []).flatMap { meaning in
            (meaning["definitions"]?.items ?? []).compactMap { item in
                guard let definition = item["definition"]?.text, !definition.isEmpty else { return nil }
                return (definition, item["example"]?.text ?? "")
            }
        }
    }
    var studyExamples: [String] { studySenses.map(\.1).filter { !$0.isEmpty } }
    var shortMeaning: String? {
        if let value = self["translation"]?["text"]?.text, !value.isEmpty { return value }
        return studySenses.first?.0
    }
}
