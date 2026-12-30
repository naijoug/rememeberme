import Foundation
@preconcurrency import CoreData

extension LocalRepository {
    /// Read saved contexts in one generation. Only reading/search requests need
    /// these records; keep ordinary list paging independent of history size.
    public func studyEntries(query: String = "", sort: EntrySort = .updated) throws -> [VocabularyEntry] {
        let owner = self.owner
        return try context.performAndWait {
            let generation = Self.generation(try Self.partition(context, owner))
            let request = NSFetchRequest<NSManagedObject>(entityName: "Entry")
            request.predicate = NSPredicate(format: "owner == %@ AND generation == %@ AND deleted == NO", owner, generation)
            request.sortDescriptors = [
                NSSortDescriptor(key: sort == .count ? "count" : "updatedAt", ascending: false),
                NSSortDescriptor(key: "id", ascending: true)
            ]
            request.fetchBatchSize = 100
            let entries = try context.fetch(request)
            var results = [VocabularyEntry]()
            for start in stride(from: 0, to: entries.count, by: 100) {
                try Task.checkCancellation()
                let page = try entries[start..<min(start+100, entries.count)].map { try Self.decode(VocabularyEntry.self, $0) }
                let history = NSFetchRequest<NSManagedObject>(entityName: "Encounter")
                history.predicate = NSPredicate(format: "owner == %@ AND generation == %@ AND entryID IN %@", owner, generation, page.map(\.id))
                history.sortDescriptors = [NSSortDescriptor(key: "position", ascending: false)]
                var byWord = [String: [Encounter]]()
                for row in try context.fetch(history) {
                    guard let key = row.value(forKey: "entryID") as? String else { continue }
                    byWord[key, default: []].append(try Self.decode(Encounter.self, row))
                }
                for var entry in page {
                    entry.history = byWord[entry.id] ?? []
                    if query.isEmpty || entry.word.localizedCaseInsensitiveContains(query)
                        || entry.notes.localizedCaseInsensitiveContains(query)
                        || entry.history.contains(where: { $0.context.localizedCaseInsensitiveContains(query)
                            || $0.url.localizedCaseInsensitiveContains(query) }) {
                        results.append(entry)
                    }
                }
            }
            return results
        }
    }
}
