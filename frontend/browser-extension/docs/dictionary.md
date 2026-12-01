# Dictionary sources and server lookup

## Server dictionary source update 0.1.8

The extension now queries a versioned server dictionary through the fixed product
API. It does not package the full Remember Me, WordNet or IPA datasets. This describes
the current source and candidate build, not proof that the new APIs are deployed.
The server and gateway must be released before distributing this lightweight client.
See the [implementation plan](../../../docs/server-dictionary-implementation-plan.md).

`POST /api/v1/public/lookup/entry` accepts `{ word, target: "zh-CN" }` and returns
independent definition, translation, phonetics and category fields. The reviewed
Remember Me entry takes priority; a missing English entry falls back to server
WordNet. IPA always uses the exact selected spelling. This endpoint never calls
an external provider or generates a new entry. The extension combines concurrent
English, Chinese and IPA subscribers into one entry request.

English and Chinese fields still missing after entry lookup use the existing
public dictionary and translation endpoints independently. The existing dictionary
gateway tries Free Dictionary API at the edge, then the Node WordNet/provider
fallback. Translation uses Magpie with its configured MyMemory fallback. Older
clients retain those existing endpoints. No login or user API setting is required.

## Reviewed Remember Me catalog

The initial server bundle preserves catalog `627b40fb6ca5ca2e4c763b0e`: **15,434 exact
spellings / 29,399 senses**, including bilingual examples and collocations. The
reviewed data bytes are unchanged from the 0.1.7 extension. These are selected
common and study-list spellings, not distinct lemmas or a measured frequency rank.
AI-assisted review is not human expert certification or a guarantee of exhaustive,
error-free senses. The [review workflow](../../../backend/docs/dictionary-build.md)
remains separate from the online server and account database.

Inputs are trimmed and lowercased. Capitalized homographs share a key; generated
forms are not aliases for reviewed entries. Approved release validation and hashes
run when the backend is built and started. Runtime reads are bounded and cached.
A broken field is unavailable, not a normal dictionary miss; successful fields
remain displayable. The UI renders data as text without provider footers.

Saved definitions retain `source: 'rememberme-dict'`. The Chinese `source: 'magpie'`
is a legacy wire/native compatibility value, not a claim that each lookup used a
model. `translation.dictionary` identifies the reviewed version, entry hash and
review method. Bilingual examples and collocations retain their existing optional
fields. Updating the dictionary does not rewrite saved counts, history or snapshots.

## Local query cache and offline use

`rememberme-lookup-cache-v1` is separate from vocabulary and exports. It holds at
most 5,000 words and 20 MiB of serialized field payloads, with a 256-entry memory
cache; IndexedDB metadata overhead is additional. Each field retains its own age
and version. Failed refreshes cannot replace good fields or reset their ages.

Reviewed data, WordNet and IPA are fresh for seven days. Existing online translation
freshness remains seven days for Magpie/Hermes and one hour for MyMemory. Positive
results remain usable for at most 30 days; normal misses expire after five minutes.
Unavailable, malformed, timed-out and rate-limited responses are not negative hits.
A newly observed bundle version makes older fields stale. Stale results can display
before an active subscription refreshes them; failures retain usable data and back off.
The old translation database remains a read-only fallback, not a source of bulk cache migration.

Saved vocabulary definitions remain readable offline regardless of query-cache age.
Practice reads only saved meanings and existing local caches via `LOOKUP_CACHE_ONLY`;
it never fills missing IPA or translations through the network. A new uncached word
requires connectivity. Storage failures must not disable online lookup.

Entry transport has a three-second budget; English and Chinese fallback transport
retain eight and nineteen seconds respectively. End-to-end UI deadlines are thirteen
seconds for English, twenty-five for Chinese and four for IPA. Translation alone
retains its one eligible transport retry; 4xx and explicit non-retryable errors do
not retry. Cancellation follows active subscribers through the existing Port protocol.

## Exam word-list categories

`GET /api/v1/public/lookup/catalog` returns versioned coverage summaries and a compact
word-to-category bitmask index, without definitions, examples or IPA. The extension
fetches it on user lookup or opening vocabulary UI, caches a complete snapshot, and
normally checks at most daily. It does not upload saved vocabulary to classify it.
First-load failure leaves All word lists usable and does not treat unknown membership
as absence. Existing cached lists can continue to be used when refresh fails.

| Category | Approved / supported source words | Excluded source items |
| --- | ---: | ---: |
| KET | 1,606 / 1,606 | 146 |
| 四级 | 3,846 / 3,846 | 3 |
| 六级 | 5,406 / 5,406 | 1 |
| 专八 | 12,197 / 12,197 | 0 |
| 托福 | 6,970 / 6,970 | 4 |
| 雅思 | 5,038 / 5,038 | 2 |

Categories overlap and must not be added together. KET uses pinned Cambridge August
2025 headwords; other memberships use the pinned community lists. Unsupported phrases,
abbreviations and open-ended appendix sets are excluded. Labels describe list
membership, not the difficulty of every sense or official exam certification.
Classification does not change saved words or sync payloads.

## Pronunciation

Server IPA retains **146,548** supported spellings: **124,987 US** and **65,119 UK**
entries with overlap, from [ipa-dict](https://github.com/open-dict-data/ipa-dict).
Multiple pronunciations are preserved; some spellings have only one accent or none.
No contextual heteronym selection occurs. A definition's base-form IPA never replaces
the selected inflection. Missing IPA does not block definitions or playback.

The [metadata](../../../backend/resources/dictionaries/ipa/metadata.json),
[notice](../../../backend/resources/dictionaries/ipa/NOTICE.txt), license files and
unmodified compressed source TSVs now live with the backend bundle. US data is
cmudict-ipa-derived; UK data is ipacards-derived. Rebuild with the existing
`scripts/build-ipa.py` converter and seal a new backend bundle before release.
The component preview uses synthetic phonetics, without accessing real vocabulary.

Playback still uses browser speech synthesis with exact US/UK voices, preferring
local voices. A remote matching voice may send the clicked word to the browser's
speech provider. The extension does not fetch audio URLs from dictionary data or
send the page sentence/URL to speech. Practice uses local US voices only. Displayed
IPA does not force the voice engine to choose a particular pronunciation variant.

## WordNet and publishing

Server WordNet retains 82,810 single English headwords, sense order and verified
regular suffix candidates. Irregular forms and function-word coverage remain
incomplete; unknown words are not assigned invented definitions. WordNet supplies
English lexical data, not Chinese translations or pronunciation.

Pinned archive details and original permission notices are under
[WordNet resources](../../../backend/resources/dictionaries/wordnet/metadata.json).
The existing `scripts/build-wordnet.py` validates its pinned input and now writes
backend resources. No dataset is copied into the browser build.

Runtime resources are sealed under [backend/resources/dictionaries](../../../backend/resources/dictionaries/README.md).
The backend build validates them and deployment archives include them independently
of the extension. Keep generation databases, private review notes and backups out
of runtime archives. Release a compatible API before the lightweight extension;
rollback must keep entry/catalog available to clients already installed.

## Privacy boundary

An uncached selection now sends the selected word and Chinese target to Remember Me,
even for words previously served entirely from packaged assets. A server dictionary
hit does not forward the word to an external lookup provider; a missing field may
use its existing fallback. Ordinary lookup excludes page sentences, URLs and saved
vocabulary lists, omits account credentials, and does not create an account or enable
sync. Optional sentence explanation remains a separate consent-and-click flow.
This extension is not fully offline. Exports can contain sensitive saved context.
