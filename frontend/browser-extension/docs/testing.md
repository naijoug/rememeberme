# Verification and browser checklist

## Learning sentence editor (2026-12-12)

Run `npm test -- components/SentenceEditor services/study services/review-examples services/anki services/cloud-vocabulary` and `npm run compile`. Check an older encounter after importing more records and after resetting its count. Verify that invalid input, stale vocabulary scopes, stale edits and malformed messages cannot replace the saved example.

In a disposable profile, select a passage, trim it and edit it to contain two whole matches. Check that the preview masks both and excludes compounds. Pin the result, reload and search for a phrase found only in the original. Check its cloze prompt and the downloaded Anki file with the sentence option enabled. Confirm that cancel preserves the edit and restoring returns to the original. Compare JSON before and after. Try simultaneous edits in two popup tabs and adding a missing sentence.

Node 22.22.3 passed 554 tests in 65 files, type checking, the Chrome build and directory integrity. Chromium 153 exercised the above popup flows, including literal markup, light and dark mode, two-tab conflict handling and unchanged JSON. Local logs and captures are in `.qa/sentence-editor/`. Account checks used mocks. Live account sync, Anki desktop import and the everyday Chrome profile were outside this run.

## Single-article practice (2026-12-12)

Run `npm test -- services/practice components/practice services/video-content components/VocabularySearch` and `npm run compile`. Check that changing the account or source, or supplying a mixed selection, cannot overwrite an existing round. Include old practice data, duplicate saves, zero counts, URL queries and fragment routes, timestamped captions, mode changes, cached translations and missing meanings.

In a disposable profile, import two synthetic articles from the same host. Give one word a different meaning in each. Search for a sentence that matches just that word. Expand its record and choose **只练这篇**. Verify the full set of eligible words on that page, the selected meaning and the absence of unrelated words. Cancel replacement, then confirm it. Finish the second group, select **再练本组** and compare JSON exports.

Node 22.22.3 passed all 545 tests in 64 files, type checking, the Chrome build and directory integrity. Chromium 153 exercised the two article groups, deduplication, zero counts, replay markers, unsafe source exclusion, both modes, replacement, typing, repeat and unchanged JSON using synthetic records. Local captures and logs are in `.qa/article-practice/`. The checks did not use a live account or verify audible speech or the everyday Chrome profile.

## Daily review and search (2026-12-12)

### Second pass and matched Anki export

Run `npm test -- components/review services/review services/cloud-vocabulary.test.ts components/AnkiExport.test.ts services/anki.test.ts components/VocabularySearch.test.ts`. Include a lost grade response, owner change, deleted word, newly due word and late read after closing the dialog. Verify that retries leave the twenty-word admission limit, next due time, pinned example, sync operations and JSON unchanged.

With a disposable profile, save two meanings for *charge*, an entry without a sentence and a third word. Grade one in each category. Retry two, check the alternate sentence and fallback, then close and reopen. Search for *battery*, opt into sentence and source and compare the downloaded card with its preview. Repeat with a hostname shared by several words and navigate the selected previews. Reopening export should reset both optional fields.

The second pass was checked on Node 22.22.3 with 529 tests in 64 files, type checking, Chrome build and directory integrity. Chromium 153 loaded the build in a disposable profile. Synthetic new and due cards, light and dark layouts, Escape, retry totals, unchanged queue and JSON, matched sentence and hostname previews, and downloaded Anki text passed. Account tests used mocks. Local captures and logs are in `.qa/review-round/`. This run did not exercise a live account, Anki desktop import or the everyday Chrome profile.

### Original daily review checks

Run `npm test -- services/review services/cloud-vocabulary.test.ts components/review components/VocabularySearch.test.ts entrypoints/popup/App.test.ts` and `npm run compile`. The tests cover queue order, daily limits, scope and version checks, retries of frozen requests, simulated concurrent grades, safe cloze rendering and original record numbers for search hits beyond the first ten.

Use a disposable extension profile with synthetic records for two meanings of one word and another word missing its context. Check both review modes, switching examples, missing-context fallback, explicit grading, reopening the popup and unchanged local JSON exports. Search by sentence and domain, open a hit and check toolbar position, back navigation and dark mode. Cross-device acceptance requires a separate account test.

## Study tools (2026-12-12)

Run `npm test -- services/study services/review services/site-settings services/practice services/video components/practice components/video tests/content` and `npm run compile`. Use a disposable browser profile with synthetic records. Pin an older example, choose a sense and reload. Compare JSON before and after. Check the Anki download with both optional fields off and then on. Filter practice by site and check the new tab. Verify linked forms retain independent counts.

For live checks, opt into highlighting on one fixture host, insert text dynamically and disable the host. Use a local HTML video with a caption track, save a cue and reopen the link. Test notification permission denial, delivery, click and revocation separately. Mocked alarms, tab messages and caption fixtures do not establish system delivery or compatibility with third-party players.

Local verification on 2026-12-12 used Node 22.22.3. All 517 tests passed across 62 files with `--maxWorkers=2 --testTimeout=60000 --hookTimeout=60000`. Type checking, the Chrome build and the built directory integrity check passed. Headless Chromium loaded the build in disposable profiles and exercised cloze, grading, search, dark mode, a pinned example and selected meaning after reload, Anki download, and opening a site-filtered practice tab. Synthetic JSON exports were unchanged. Local logs and captures are under `.qa/worktree-check/`. Live notifications, on-page highlighting, video playback and account sync were outside this browser run.

## Server dictionary candidate 0.1.8

Run the backend dictionary-assets and gateway/bridge tests plus its typecheck, build and extracted-release check. The data tests compare every approved entry, all 146,548 exact IPA spellings and all six category memberships. Extension `server-lookup.test.ts` exercises disk persistence, count/byte eviction, per-field age/version preservation, negative expiry, partial failures, cancellation and shared requests. Other tests retain legacy readers solely as conversion regressions against backend resources; they no longer demonstrate packaged runtime dictionaries.

Build the formal ZIP, then run `scripts/verify-server-dictionary.cjs` with `REMEMBERME_PLAYWRIGHT_PATH`. It redirects only the lookup transport into a disposable local gateway/bridge/Node chain, blocks other network traffic, loads the exact ZIP, verifies one cold request for three fields, classification, cache persistence across a browser restart, offline practice with zero query traffic, unchanged synthetic exports and uncached-offline failure. Output belongs in `.qa/server-dictionary/`. It does not prove public deployment or the everyday browser update. `verify-typing-practice.cjs` covers legacy cached translation with missing IPA and no online fill.

The previous `verify-learner-dictionary.cjs` whole-pack harness applies to 0.1.7 and older. For 0.1.8, full data parity is server-side and browser acceptance uses the new harness. Existing historical verification receipts below remain version-specific.


## Local capture output

Verification screenshots and recordings belong in this package's ignored `.qa/`
directory. Capture scripts default there; keep any `REMEMBERME_ACCEPTANCE_DIR`
override under an ignored `.qa/` location too. Local screenshot paths in dated
reports are intentionally unavailable in fresh clones. Keep concise verification
summaries and selected structured receipts in docs; do not commit disposable images.

## Word dictation verification (2026-11-08)

Run `npm test -- components/practice services/practice-engine.test.ts services/practice-store.test.ts services/practice-client.test.ts entrypoints/popup/App.test.ts`
and `npm run compile`. Dictation checks cover automatic progression, local-voice
start/pause/retry, delayed voice discovery, stale callbacks, exact overlay characters,
hidden accessible hints/tooltips, explicit reveal, theme persistence, missing meanings,
unchanged exports and existing concurrency/recovery boundaries.

Browser checks should exercise the real extension in a disposable profile: both
modes in light/dark, typing/backspace/typo reset, hint reveal, pause/resume, automatic
advance, reload recovery, missing voices and 390px layout. Compare the accepted
references under `frontend/designs/rememberme-extension/dictation/` against captures
under `.qa/dictation-redesign/`. Speech events establish local engine operation,
not subjective audible quality. See [the executed record](verification/2026-11-08-dictation-redesign.md).

## Typing practice verification (0.1.7)

Practice source/engine, store/account integration, client, input, page and confirmation
tests use only fixtures. They cover source attribution/masking, finite retries,
transaction aborts, unknown saves, boot scopes, hints across restart, remote tombstones
with pending writes, same-ID owner isolation, stale reads/tabs and unchanged exports.
Component checks cover IME Enter, paste, focus pause, literal markup and pinned clear
confirmations. The 0.1.7 suite adds direct letter feedback, same-word typo reset,
automatic completion/advancement, first-character focus forwarding, optional Spelling,
local-only pronunciation and cached-meaning race handling. Review regressions cover
Escape/blur/Settings during delayed saves, spelling result feedback and end-of-round
difficult words and result breakdown. Release tests require practice.html and its transitive assets for
0.1.6 while preserving historical permission sets.

Review regressions also cover native IME Enter default behavior and button guards,
unrelated-question updates without input loss, repeated tab activation, frozen caller
payloads, ASCII-only comparison, malformed nested records, confirmed repair and
legacy optional source metadata. See [the review record](verification/2026-11-05-typing-practice-review.md).

`scripts/verify-typing-practice.cjs` uses a packaged extension and disposable Chrome
for Testing profile. Set `REMEMBERME_PLAYWRIGHT_PATH`, `REMEMBERME_TYPING_ZIP`, optional
`REMEMBERME_PREVIOUS_ZIP`, and `REMEMBERME_ACCEPTANCE_DIR`. Lookup/account hosts are
blocked. Synthetic vocabulary alone is imported; no user profile/account is used.
See [the current interaction acceptance](verification/2026-11-05-typing-flow-review.md).
The current harness checks Copy without Enter/Check/Next, local Chinese cache/IPA,
continuous multi-word input, confirmed mode changes and visual fixtures. Earlier
verification records retain their historical UI and artifact hashes.

Physical IME, screen-reader speech and the everyday installed toolbar remain separate
checks. Injected account tests are not hosted-sync acceptance. Watcher health alone
cannot prove an installed browser loaded the practice entry.

Magpie regressions cover persisted v3 caches, literal translation rendering without source footers, all
three translation sources through import/export, unchanged reset/history
semantics, and real loopback HTTP through the backend Magpie adapter with a
synthetic provider. Older installed clients require the 0.1.2 update before
consuming Magpie results. A packaged build is not proof of an installed update.

First-lookup recovery tests cover stalled headers/bodies, TLS/network errors, one bounded
retry, late-response cancellation, a nine-second first attempt/19-second total
budget, no retry for HTTP 4xx or structured `retryable: false` errors, bounded
error JSON, malformed/oversized responses, and same-word coalescing without
vocabulary writes. Backend quota errors returned as retryable HTTP 503 remain
eligible; HTTP 429 is never retried.

Word-provider regressions cover the three-second Magpie deadline, two-failure
30-second circuit, direct fallback while open, one coalesced half-open probe,
failed-probe reopening, successful recovery, stale completions, local capacity
rejection and unchanged success-cache lifetimes. Sentence explanation keeps its
separate deadline. Live before/after diagnostics are separate from mocks; see
[the comparison](../../../backend/docs/verification/2026-11-04-translation-resilience.md).

Run commands from `frontend/browser-extension/` after the setup in [README](../README.md). Automated tests use happy-dom and disposable browser/storage mocks. They have no production access and do not call the live dictionary API.

## Choose checks for the change

| Change | Verification |
| --- | --- |
| Prose or links only | Review changed facts and resolve local links; no application test suite required |
| Service logic | Run the affected test files and `npm run compile`; add cases for changed behavior or reproduced bugs |
| Vue behavior or rendering | Mount the affected component, exercise its interactions and run `npm run compile` |
| Content/background entrypoints, messaging, runtime or build configuration | Relevant tests, `npm run compile`, a Chrome build, and browser checks for affected flows when available |
| Release or cross-browser behavior | Complete suite and production package for each claimed target; record installed browser acceptance for that target. The current release scope is Chrome only |

For example: `npm test -- components/HistoryItem.test.ts`. Run `npm test` for shared changes spanning several flows. Repeat or broaden verification when changes or failures justify it; passing checks do not need repeated runs without a reason.

## What the automated tests establish

- `services/storage.test.ts`: import/export, merging and invalid-data rejection using mocked WXT storage.
- `services/storage-concurrency.test.ts`: overlapping saves, mixed mutations/reads and recovery after write/import failures. Storage reads/writes clone values to model independent browser storage snapshots.
- `services/storage-client.test.ts`: real client, background handler and storage service over a mocked message transport; simultaneous page requests and context-menu writes, completed-write acknowledgements and failures without local fallback.
- `services/word-utils.test.ts` and `services/context-extractor.test.ts`: validation, ordinals and sentence extraction.
- `services/context-menu-handler.test.ts`: handler behavior using fake dictionary, storage and tab-message dependencies. This does not exercise a browser's native context menu.
- Record regressions cover single-word reads, one successful write per popup session, rapid duplicate clicks, spinner/solid bookmark rendering, closing and reopening the same word, definition retries during/after saving, stale replies from earlier sessions, sentence/time/URL round-tripping, reset retaining history and manual recovery after write failure without automatic retry. Context extraction uses real DOM ranges, including inline links/emphasis, repeated words, split text nodes and code URLs.
- Context-menu regression tests cover connection checks before dictionary requests, frame/URL targeting, one local reconnect attempt, restricted-page rejection, and toolbar fallback without duplicate saves. `services/context-menu-status.test.ts` checks action/browserAction badge/title calls using mocks.
- `services/dictionary.test.ts`: local-hit network avoidance, online fallback after local failure, mocked slow responses, deadlines covering stalled JSON bodies, coalesced requests, network-error recovery and non-retried 404/429 responses. Live service access is a separate diagnostic, not part of automated tests.
- `services/phonetics.test.ts`: real backend US/UK IPA through the legacy comparison reader for reported words and inflections, exact spelling, coalesced local reads, misses, invalid data, bounded stalled-body recovery, all 64 shard/source mappings, source hashes and shipped notices. No external network is used. Background tests validate and dispatch `GET_PHONETICS` separately without definition requests or vocabulary writes.
- `services/translation.test.ts` / `services/translation-cache.test.ts`: real disposable fake-indexeddb stores with mocked providers; more than 500 retained entries, indexed LRU eviction, restart persistence, migration/version boundaries, stale previews, refresh coalescing/backoff/cancellation, storage failure and unchanged vocabulary isolation. Port/content regressions cover cached messages that keep subscriptions open, late previews and the 120 ms selection boundary.
- `services/pinyin-format.test.ts` / `components/TranslationText.test.ts`: the reported numbered-pinyin regression, four tones and neutral tones, vowel priority, `ü` / `v` / `u:`, punctuation/spacing, unknown/non-pinyin numbers, idempotence, reactive display of old snapshots without changing raw text, literal markup and malformed legacy translations.
- `services/bilingual-lookup.test.ts`: context-menu lookup combines successes and rejects only total failure, using disposable providers.
- `services/offline-dictionary.test.ts`: real backend data through the legacy comparison reader for the reported word and other fixtures, verified regular word forms, exact-match priority, part-of-speech checks, index/shard completeness, sense ordering/examples, bounded full local lookup and failed-read recovery; fetch reads disposable local fixtures with no external network access.
- `services/background-handler.test.ts`: lookup success/failure, vocabulary request validation and legacy imported-word compatibility.
- `components/HistoryItem.test.ts`: real Vue rendering of untrusted text, literal matching and source-link protocols.
- `entrypoints/popup/App.test.ts`: mounted popup and child components, including sorting, search, reading-view navigation, theme persistence, delete/cancel, reset and import, using the real background handler with mocked transport and storage.
- `components/WordList.test.ts`: bounded virtual rows, scrolling to the final word, selection into a separate reading view and list replacement. Details no longer expand within virtual rows.
- `components/SelectionPopup.test.ts`: actions in the persistent header, viewport clamping/flipping, stable control position after interaction, recording during lookup and retry affordances using mocked geometry.
- `components/WordPronunciation.test.ts`: distinct exact US/UK voices, local preference, asynchronous voice discovery, selected spelling, stop/switch/word-change/unmount, stale callbacks, retryable failures/timeouts, unsupported browsers, literal/malformed phonetics, loaded US/UK IPA beside icon-only controls, stale IPA replies and separate retry. Playback checks also cover sound-wave state on speech start/end, accent switching, late start callbacks, repeat-click stop, word changes, errors and timeouts. Speech and message data are mocked; these checks do not establish audible output or accent quality.
- `services/theme.test.ts`: system preference changes, cross-surface storage notifications, stale initial-read protection, separate preference storage and cleanup after extension invalidation.
- `components/HighlightedText.test.ts`: literal untrusted examples and malformed legacy optional example values.
- `tests/content.test.ts`: content entrypoint with real DOM selection and popup components, but a mocked browser runtime; ShadowRoot isolation, reopening, saving, stale responses, UI deadline/retry, Escape, one successful write per popup session and theme updates. Keep entrypoint tests outside the top level of `entrypoints/` so WXT does not discover them as extension entrypoints.
- Content tests also exercise the real WXT context's invalidation and reinjection cleanup (with deterministic postMessage delivery). `services/local-feedback.test.ts` covers script registration/replacement without tab reloads, restricted-tab failures and server reconnection with mocked browser/WebSocket APIs.
- Content interaction regressions cover page/body scrolling, drags beginning inside and ending outside, deliberate outside clicks, captured selection snapshots, new selection clicks and cancellation of delayed opening on Escape/close.
- The page card now uses a closed shadow root to encapsulate encounter history. Content tests capture it through a test-owned `attachShadow` spy; production code does not expose a debug root. Browser validation must not assume `host.shadowRoot` or ordinary page selectors can read the card.
- `scripts/local-feedback-health.test.mjs`: a registered job with `state = not running` / exit code 0 is recovered, healthy jobs are reused, permission failures are not mistaken for absent jobs, and both popup development assets must be reachable as JavaScript. These tests do not start real LaunchAgents or enable browser extensions.

These are not installed-extension E2E tests. A successful build also does not prove runtime browser compatibility, native menu behavior, live API availability or real storage quotas. The optional [release smoke script](release/README.md#optional-installed-browser-smoke-check) uses an externally available Playwright installation and a disposable Chrome for Testing profile; it is separate from `npm test`, extracts the formal ZIP, verifies packaged English and live server translation in a disposable profile, and checks legacy migration and process restart. Native toolbar/context-menu checks remain distinct. Playwright and MSW are not project dependencies.

## Manual browser checklist

Use a disposable browser profile and fixture vocabulary. Build the target and load the path documented in [README](../README.md). Serve this package locally with `python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/test-selection.html`. Packaged definitions need no external network; live online-fallback checks need internet access. Stop the local server when finished.

Mark each case **Not run**, **Pass**, **Fail**, or **Blocked**, with evidence. The checklist itself does not mean any case passed.

| Case | Expected result |
| --- | --- |
| Select a valid word, close with X or Escape, then select another | Correct card, position and definition on each selection; closing does not save |
| Select words in quick succession | Late results and errors do not replace the latest word's definition |
| Select `trick` or `having` against the local server fixture, then repeat with transport offline | Exact US/UK IPA comes from the service on a cold lookup and from cache on the offline repeat; no saved data changes |
| Use a word missing one or both IPA fields, or fail the entry response | Missing data and retry behavior remain explicit; speech and successful definitions continue |
| Switch accents, click the active button, change words, or close during speech | The active speaker waves animate after speech starts; previous playback stops and the animation returns to idle; late speech callbacks cannot change a newer playback. With reduced motion, retain the active highlight but no animation |
| Select `storage` in light/dark themes and at a narrow width | Word-list memberships appear as separate bordered tags with gaps; tags wrap without horizontal overflow inside the closed-shadow card |
| Use a browser/device without one accent voice or force a speech failure | Missing accent is disabled with system-voice guidance; no substituted accent; error/timeout remains retryable without affecting definitions |
| Click the bookmark counter repeatedly while saving and after success; then close and reselect the same fixture word | Spinner replaces the outline bookmark without changing button width; success shows a solid bookmark and one count/history increment. Further clicks in that card do nothing. A newly opened card can record once again. Actual installed-Chrome count/history acceptance: [2026-10-14 record](verification/2026-10-14-installed-forget-button.md); the transient spinner was not captured in that browser run |
| Retry failed definitions while a save is pending and after it succeeds; separately fail a fixture save | Definition retry preserves the spinner/success lock. A failed save leaves the count unchanged and restores manual retry without an automatic write |
| Open Records and expand one numbered entry | The sentence, local date/time including seconds and complete source URL match that record; only HTTP(S) URLs are links |
| Reset a fixture word, record it again, then export/import | Count restarts while old history survives; record numbers need not equal count; all contexts, timestamps and URLs round-trip |
| Save fixture words concurrently from two pages and the context menu | Every save survives; same-word counts/history include every successful operation |
| Interleave a fixture import, reset, delete and save | Final state follows the background's queue order; unrelated entries survive |
| Select text and open its right-click menu | Remember Me appears; a valid word saves and reports the new count |
| Select multiple words or non-English text, then use the menu | Validation error; no lookup or save |
| Open the context menu without selected text | Remember Me selection item is absent |
| Select a reviewed word with providers blocked but the self-hosted service available | Server dictionary hit succeeds without an external provider; disconnecting the service requires a cache hit |
| Select Having, then close and select it again | Server WordNet `have` verb definition, Having title and Base form: have caption; no Vue attribute warning; saving retains the selected word |
| Open technical, scroll its long reading body to the end and continue scrolling | The bookmark counter stays beside the word; internal edge scrolling does not move the page or dismiss the card |
| Scroll the page, or drag text from inside the card and release outside | Card remains open; a subsequent deliberate outside click still dismisses it |
| Start selecting another word, then press Escape before the debounce finishes | Card stays closed; no delayed reopening or lookup |
| Select curated while the English dictionary is unavailable | Chinese translation appears independently and can be saved; English failure does not replace it with an error screen |
| Fail Chinese translation while a local English result succeeds | English remains usable; a quota/network-specific Chinese note offers retry |
| Fail both sources for a word absent from the local index, then click the counter | Lookup error stays retryable; the explicit click records the word and context with an empty definition |
| Right-click on a page without a receiving script, or navigate away during lookup | Connection checked before lookup; feedback mode retries page connection once; toolbar fallback preserves the original failure or completed-save result |
| Open the toolbar popup, sort, open a word, reset, cancel deletion, confirm deletion | Display and stored data agree; reset preserves history and cancel preserves the word |
| Load over 100 fixture words, open a long history, go back and scroll to the final word | Detail scroll does not affect virtual rows; list position restores on back and the last word is reachable |
| Open Settings and switch Theme between Light and Dark | Toolbar and open page card update consistently and the choice persists without changing vocabulary |
| Stop both online responses for a word absent from the local index | Within the source-specific deadline (10 seconds English, 22 seconds Chinese) the loading UI becomes a retryable error; the counter can still record the selected word/context |
| Delete a word after scrolling deep into a large vocabulary list | Confirmation covers the viewport; cancel preserves the entry and confirm deletes it |
| Export fixtures, import into an empty disposable profile | Counts and history survive the round trip |
| Import a malformed file | Clear error and existing vocabulary remains intact |
| Import context containing HTML and a non-HTTP(S) URL | Markup displays literally; the URL does not become a link |
| Try a browser-internal or otherwise restricted page | Record the limitation; do not claim all-page support |
| Load the local feedback build, keep text in a page input and edit a content source | New behavior appears without a page reload or duplicate selection/save listeners; input and scroll position survive |
| Stop/restart the local feedback server | The extension reconnects; the popup and subsequent content updates work again |

## Record an actual run

Create a dated record under `docs/verification/` only after executing checks. Include:

- Date, commit or working-tree description, Node version, OS and browser versions.
- Commands actually run and their results.
- Manual case outcomes and evidence, including blocked or unexecuted cases.
- Failures caused by the change, their fixes, and the affected checks rerun.

The [archived test template](archive/context-menu-test-template.md) has an unfilled date and result boxes. It is historical planning material and provides no verified browser results.

Recorded runs: [2026-09-20 documentation and safety changes](verification/2026-09-20-documentation-and-safety.md), [2026-09-22 concurrency and large lists](verification/2026-09-22-concurrency-and-large-lists.md), [2026-09-22 local feedback](verification/2026-09-22-local-feedback.md).

Latest error-handling run: [2026-09-29 dictionary and page-connection errors](verification/2026-09-29-dictionary-and-page-errors.md).

Local service recovery: [2026-09-29 local Chrome service recovery](verification/2026-09-29-local-service-recovery.md), including real everyday-Chrome observations and the remaining extension-enable step.

Release preparation: [2026-09-29 release preparation](verification/2026-09-29-release-preparation.md), including the optional installed-extension smoke run and its remaining browser limitations.

Paper & Sage redesign: [2026-09-29 UI, themes and lookup states](verification/2026-09-29-paper-sage.md), including actual light/dark visual comparisons, automated checks and remaining installed-extension browser gaps.

Local-first dictionary: [2026-09-29 packaged WordNet and online fallback](verification/2026-09-29-offline-dictionary.md), including real installed-Chrome lookups for serendipity/meticulous, packaged-data checks and legacy backup compatibility.

Repeated warning inspection: [2026-09-30 GitHub warning records and Having lookup](verification/2026-09-30-warning-records-and-word-forms.md).

Chinese translation: [2026-09-30 curated and independent bilingual results](verification/2026-09-30-curated-translation.md).

Popup interaction: [2026-09-30 persistent header and accidental dismissal fixes](verification/2026-09-30-popup-interactions.md).

Encounter counter: [2026-09-30 counter and individual record inspection](verification/2026-09-30-encounter-counter.md).

## Tencent backend and durable browser sync

`services/cloud-vocabulary.test.ts` uses fake IndexedDB to test old-store retention,
legacy export/reset/import, atomic rejection, exact response-loss retry after
reopening, captured conditional versions, additive acknowledgment conflicts,
paged history/restart, account isolation and epoch recovery archives.
Regressions also gate the actual context-menu handler while switching to local,
another account or away-and-back; the late save must report an error and leave
both partitions/outboxes unchanged. Large copy/import fixtures use multibyte
definitions to check the UTF-8 request ceiling, retained event order, subsequent
writes, exact history-chunk retry after restart and causal reset versions.
Single-record overflow checks require atomic account rejection and an unchanged
anonymous backup.
See [2026-10-14 account scope and upload-size regressions](verification/2026-10-14-account-scope-upload.md) for the executed checks and remaining installed-client limits.
`services/backend-client.test.ts` checks PKCE/callback, exact request bodies,
refresh coalescing, credential-save retry and late refresh after offline disconnect.

From `backend/`, after installing both package dependencies and building the API,
run `npm run test:browser`. It bundles actual extension source with synthetic WXT
storage/fake IndexedDB and connects to random loopback HTTP/real SQLite; it never
accesses an installed extension or actual vocabulary. Provider inference is
synthetic. The harness additionally sends both large copy/import histories through
the real HTTP body reader, verifies every event in SQLite and syncs later resets.
Installed upgrade, OAuth callback IDs, real Hermes, cross-client hosted
sync and storage-quota/large-vocabulary performance still require browser checks.

## Server lookup routing

Dictionary tests cover local hits, anonymous server misses/shard recovery and deadlines without direct provider requests or login. Translation tests cover server Hermes/MyMemory sources, short fallback-cache expiry and persisted public/legacy caches, malformed output, service timeouts and retained anonymous caches. Provider quota/body/timeout tests now run in `backend/tests/lookup.test.ts`; all providers there are synthetic.

`npm run test:browser` additionally bundles the actual dictionary/translation services and verifies server dictionary, Hermes and MyMemory fallback through anonymous real loopback HTTP. Its network guard forbids direct client provider requests. Installed Chrome and live provider acceptance are separate; see [2026-10-14 server lookup verification](verification/2026-10-14-server-lookups.md).

Public route tests verify exact CORS, word-only validation, IP limits and no account/session/vocabulary creation. Popup tests require no initial connection panel or API input. Current source exposes optional Account & sync controls; its tests verify explicit preview/copy/enable boundaries. Latest host/fixture UI evidence: [automatic lookup deployment](verification/2026-10-14-auto-lookup-deployment.md). A fixture component preview does not establish installed-extension update or public access.


Temporary transport verification uses `backend/tests/lookup-bridge.test.mjs` for route/credential/IP/body boundaries with disposable loopback HTTP. Current public and actual installed-Chrome lookup evidence is in [2026-10-14 temporary lookup](verification/2026-10-14-temporary-lookup.md). Browser checks only select/read a synthetic test word and close the card; never click the counter or transfer real vocabulary to test the transport.

Fixed entry/Chrome ZIP and native menu acceptance: [2026-10-15 release candidate](verification/2026-10-15-release-candidate.md). This supersedes the temporary-origin/dependency/store-material status; account sync and store approval remain excluded.

## 0.1.1 package integrity and upgrade

`npm run zip` uses a separate release staging directory and rejects incomplete extracted ZIPs. `scripts/release-integrity.test.mjs` exercises missing popup, transitive module/stylesheet/image and unsafe/development-reference failures using disposable fixtures. `services/storage-client.test.ts` now checks stalled read recovery without write retries or mutation timeouts.

Run `scripts/release-upgrade.cjs` with the accepted previous ZIP and an existing Playwright runtime for same-identity real 0.1.0 -> 0.1.1 upgrade/offline/restart evidence. This is completed-directory replacement in a disposable profile, not Chrome Web Store signing/delivery. The actual action popup check uses Chrome’s own action API. No real vocabulary or installed user profile is used. See the dated [0.1.1 package record](verification/2026-10-15-011-package-upgrade.md).

## 2026-10-25 session recovery and migration preview

The account-enabled source is covered by response-loss/restart and failed-save
refresh tests, bounded server retry/revocation tests, username rendering, literal
migration rows, stale-preview rejection, duplicate skipping and explicit copy
confirmation. The browser HTTP harness now deliberately drops a committed refresh
response, recreates the client, confirms identical retry bytes, tests migration
preview and revokes an expired-access session. See the [executed checks](verification/2026-10-25-account-sessions.md).

`preview/account.html` mounts the real account component with synthetic in-memory
messages only. It never reads extension storage or calls a backend. Use the
existing local watcher to inspect light/dark migration previews; this is separate
from installed-extension OAuth acceptance.


Installed Chrome and Mac follow-up: [2026-10-26 hosted account verification](../../../backend/docs/verification/2026-10-25-account-deployment.md#completed-browser--mac-acceptance-2026-10-26)
records actual GitHub device sessions, browser record → Mac pull, Mac reset with
retained history, deletion propagation and synthetic-word cleanup. The original
six anonymous browser words were not copied or uploaded. `preview/sync-acceptance.html`
is an ordinary static HTTP test page for this installed-extension flow; it has no
storage/API hooks and does not bypass internal extension-page restrictions.

Account settings presentation: [2026-10-26 grouped settings verification](verification/2026-10-26-account-settings.md)
covers read-only metadata, switch state/disabled/error behavior, duplicate-click
suppression, keyboard operation, migration focus and light/dark layout in the
actual 400 px popup shell with synthetic data.


Unified settings navigation: [2026-10-26 single settings page](verification/2026-10-26-unified-settings.md)
checks direct gear navigation, one Settings heading with all sections, Escape/back
focus restoration, preserved reading context, System/Light/Dark persistence and
import/export while remaining on the page. The browser preview shares the real
popup shell and uses synthetic data only.


Automatic account sync and settings navigation: [2026-10-26 verification](verification/2026-10-26-auto-sync-settings.md)
supersedes the earlier settings copy/pause behavior. It covers login activation,
account restoration, preserved pause/recovery state, downloaded-word refresh,
viewing all account words despite an earlier search, and confirmed device-word
copy with the existing sync preference. Automated HTTP checks use disposable
accounts/SQLite; UI previews use in-memory fixtures, not the installed account.

## Read Frog first-round checks (2026-10-26)

- `site-settings.test.ts`: schema/default/migration handling, corrupt/future preservation, serialized writes, trusted top-level sites, extension-only mutation, active-tab races and stale access replies.
- `SiteSettings.test.ts`: active-site toggle, saved-host recovery and confirmation before settings reset.
- `context-menu-handler.test.ts`: stop before lookup or save when the top-level site becomes disabled.
- `content.test.ts`: disable during pending/visible selection, late reply isolation and re-enable, with cleanup after invalidation.
- `popup-position.test.ts` and `SelectionPopup.test.ts`: multi-line release anchors, detached ranges, visual viewport offsets, translated/scaled hosts, stable controls and frame/listener cleanup.

`REMEMBERME_PLAYWRIGHT_PATH=/absolute/path/to/playwright REMEMBERME_ACCEPTANCE_DIR=/temporary/evidence node scripts/verify-reading-controls.cjs` checks an already built `.output/chrome-mv3` in a disposable Chrome profile. It seeds synthetic translation cache only, blocks lookup/account domain resolution, and checks actual zoom, narrow windows, transformed containers, nested scrolling, website controls, process restart and unchanged empty vocabulary. It does not validate a native toolbar popup, a native right-click menu, real provider access or account sync. See the [first-round evidence](verification/2026-10-26-reading-controls.md).

## Second-round query and explanation checks (2026-10-26)

`shared-lookup.test.ts`, `lookup-port-handler.test.ts` and the expanded public-lookup suite cover refcounts, independent cancellation, late flights, pre-start/disconnect cleanup, settings changes and cancellation before/between/after recovery attempts. Existing word-only recovery, cache, storage and count tests remain in the full suite. `context-explanation.test.ts` covers build/consent/capability gates, independent sentence caches, clear/late-result races and malformed replies; `ContextExplanation.test.ts` covers disclosure, explicit triggering, literal rendering and selection/consent invalidation.

For disposable browser acceptance, build normally and run `scripts/verify-reading-controls.cjs` for existing behavior. Build with `VITE_CONTEXT_EXPLANATION_ENABLED=true npm run build` only in an isolated source copy, then run `scripts/verify-context-explanation.cjs` with the external Playwright path. It loads real extension Ports/UI in a clean profile but replaces only its lookup responses with synthetic data, blocks real lookup/account host resolution and leaves vocabulary empty. It is not live AI quality, hosted rollout or signed-client acceptance. See [second-round evidence](verification/2026-10-26-context-explanation.md).

## Historical reviewed learner dictionary acceptance through 0.1.7

`learner-dictionary.test.ts` covers pinned local assets, shared English/Chinese
reads, exact-spelling misses, hash/size/approval failures, bounded stalls and
WordNet recovery. Translation tests require local editions to beat older online
caches without rewriting them. Component checks require literal text and no source/status footers; shared synthetic fixtures verify additive metadata through backend
sync and native import/export.

`scripts/verify-learner-dictionary.cjs` uses a fresh Chrome for Testing profile and
a copy of the production build. It blocks external lookup traffic, reads every entry in the packaged manifest in English and Chinese, inspects the actual closed-shadow selection
card, and checks synthetic save/export/reset/restart preservation. Set
`REMEMBERME_PLAYWRIGHT_PATH` to an available Playwright installation. Screenshots
and the local receipt stay under `.qa/learner-dictionary/`. This does not prove the
everyday installed Chrome loaded the update, production account sync, or Apple UI.

See [the executed review and browser receipt](verification/2026-11-06-reviewed-dictionary.md).

Classified expansion and historical packaged-count acceptance: [category review receipt](../../../backend/docs/verification/2026-11-06-dictionary-categories.md).
