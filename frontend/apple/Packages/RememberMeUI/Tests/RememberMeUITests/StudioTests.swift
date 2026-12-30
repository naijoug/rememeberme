import Foundation
import Testing
import RememberMeCore
@testable import RememberMeUI

@Test func sentenceDrillsUseLiteralBoundariesAndWeakWords() {
    #expect(ReviewCardContent.cloze("bank", in: "Bank, bank. riverbank bank-side.") == "______, ______. riverbank bank-side.")
    #expect(ReviewCardContent.cloze("can't", in: "I can't go.") == "I ______ go.")
    #expect(ReviewCardContent.cloze("run", in: "running") == nil)
    let item = SentenceDrill.examples[0]
    #expect(item.matches("could YOU give me a hand"))
    #expect(!item.matches("Could you give me hand?"))
    #expect(SentenceDrill(sentence: item.text).segment == "me a hand?")
}

@Test func spellingProgressAndRetriesDoNotGradeTheVocabulary() {
    var round = SpellingRound(words: StudyWord.starters)
    round.advance()
    #expect(round.index == 0)
    round.check("Companion ")
    #expect(round.correct && round.retry.isEmpty)
    round.check("mistake")
    #expect(round.correct && round.retry.isEmpty)
    round.advance(); round.hint = true; round.check("ROLLOUT")
    round.advance(); round.check("stil")
    round.advance(); round.check("meanwhile")
    round.advance()
    #expect(round.current == nil)
    #expect(round.retry.map(\.word) == ["rollout", "still"])
}

@Test func groupingKeepsSeparatePagesAndAnkiSourceOptIn() {
    var item = VocabularyEntry(word: "pitch")
    let first = Encounter(timestamp: 1, context: "A pitch.", url: "https://lesson.test/1", definition: item.definition)
    item.history = [first, first,
                    Encounter(timestamp: 2, context: "The pitch.", url: "https://lesson.test/1?other", definition: item.definition),
                    Encounter(timestamp: 3, context: "X", url: "javascript:alert(1)", definition: item.definition)]
    let groups = SavedLesson.groups([item])
    #expect(groups.count == 2)
    #expect(groups[0].words.count == 1 && groups[0].sentences == [first.context])
    let basic = AnkiDocument.cards(groups[0].words, sentences: false, links: false)
    #expect(!basic.contains(first.url) && !basic.contains(first.context))
    let detailed = AnkiDocument.cards(groups[0].words, sentences: true, links: true)
    #expect(detailed.contains(first.url) && detailed.contains(first.context))
}

@Test @MainActor func editsAndSecondPassDoNotRewriteSource() async throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: dir) }
    let repo = try LocalRepository(url: dir.appendingPathComponent("test.sqlite"))
    var entry = VocabularyEntry(id: "a", word: "bank", count: 4)
    entry.notes = "review nouns"
    let first = Encounter(timestamp: 1, context: "River bank.", url: "https://test.example/one", definition: entry.definition)
    entry.history = [first, Encounter(timestamp: 2, context: "The bank opens.", url: "https://test.example/two", definition: entry.definition)]
    try await repo.create(entry)
    entry = try #require(try await repo.entry("a"))
    #expect(try await repo.studyEntries(query: "RIVER").first?.word == "bank")
    #expect(try await repo.studyEntries(query: "nouns").count == 1)
    try await repo.setCopy(entry: entry, record: first, previous: nil, text: "On the river bank.", pinned: true)
    await #expect(throws: ClientError.self) {
        try await repo.setCopy(entry: entry, record: first, previous: nil, text: "A bank.", pinned: false)
    }
    let model = ReviewModel(repository: repo)
    await model.load()
    #expect(model.card?.context == "On the river bank.")
    model.reveal(); model.changeSentence()
    #expect(!model.revealed && model.card?.context == "The bank opens.")
    model.reveal(); await model.answer(.fuzzy)
    #expect(model.retry.count == 1 && model.retry.first?.history.first?.context == "On the river bank.")
    let result = try #require(try await repo.entry("a"))
    #expect(result.count == 4 && result.history == entry.history && result.reviewEvents.count == 1)
    try await repo.close()
}

@Test @MainActor func savedSensesAndFormsAreKeptSeparate() async throws {
    let definition: JSONValue = .object(["word": .string("charge"), "phonetics": .array([]), "meanings": .array([
        .object(["partOfSpeech": .string("verb"), "definitions": .array([
            .object(["definition": .string("ask for a price"), "example": .string("We charge extra.")]),
            .object(["definition": .string("supply electricity"), "example": .string("Please charge the phone.")])
        ])])
    ])])
    let entry = VocabularyEntry(word: "charge", count: 2, definition: definition)
    let cards = SenseExercise.questions(for: [entry])
    #expect(cards.count == 2)
    #expect(cards.map { $0.options[$0.answer] } == ["ask for a price", "supply electricity"])
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: dir) }
    let repo = try LocalRepository(url: dir.appendingPathComponent("vocabulary.sqlite"))
    let peer = VocabularyEntry(word: "charged", count: 1)
    try await repo.create(entry); try await repo.create(peer)
    try await repo.setRelation(from: entry.id, to: peer.id, linked: true)
    #expect(try await repo.related(peer.id).first?.count == 2)
    try await repo.setRelation(from: peer.id, to: entry.id, linked: false)
    #expect(try await repo.related(entry.id).isEmpty)
    #expect(try await repo.entry(peer.id)?.count == 1)
    try await repo.close()
}
