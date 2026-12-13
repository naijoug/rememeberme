# Browser extension behavior

## Daily review and sentence recall (2026-12-12)

Open **今日复习** from the vocabulary list. Due words come first, then **学习新词** offers the oldest new words, up to 20 per calendar day. The counts cover the selected vocabulary, independent of list filters. The device uses its local day and a synced account uses the account timezone. Paused sync, incomplete downloads and unavailable daily allowances block account review. Entries awaiting changes are skipped until synchronized.

**原句填空** uses the same schedule. Mentally supply the missing word, then choose **揭晓答案**. The popup masks every whole occurrence and cycles through distinct usable sentences from the last 20 saved records across reviews. A preferred example takes priority even when older. Missing context falls back to the word prompt. After reveal, **换一句** shows another record with its own meaning and HTTP(S) source. The card labels a fallback to the current definition.

Only **忘了 / 模糊 / 记得** schedule an answer. The first grade schedules tomorrow. Later grades restart, hold or advance through 1, 3, 7, 14 and 30 days. Closing the popup, revealing an answer, changing sentences and free dictation preserve the schedule. Grading preserves saved counts and reading history. Local schedules stay on this device, outside JSON backups and device-word copies. Synced reviews use the existing account protocol and can update the word's last-updated time.

### Optional second pass

After the due cards or the chosen new words, the summary shows this round's three grade counts. Choose **再练** to revisit **忘了** and **模糊** once each, in answer order. You can also finish or start available new words. The original review mode stays selected. With multiple usable sentences, the second pass advances one example even if the first example was pinned. The pin stays in place for future scheduled reviews. Missing sentences fall back to word recall.

Reveal each answer, then choose **还没想起** or **想起来了**. The summary keeps these results separate from the original scores. This pass leaves the schedule, new-word allowance, encounter history and sync queue unchanged. Newly due cards take priority. Deleted, unavailable or superseded cards may be skipped. Closing review or switching vocabularies clears the round.

## Study tools (2026-12-12)

- Expand a saved record to choose a meaning from that snapshot or pin a usable example. Choose **默认释义** or **取消首选例句** to undo. Confirm suggested related forms to compare their histories. Unlinking preserves both words. Counts and review schedules remain separate.
- **筛选练习** samples up to ten eligible words from the current results. Filter by hostname or by encounters saved on the device's current calendar day. An unfinished round requires confirmation before replacement.
- **只练这篇** appears inside a saved record with a usable HTTP(S) address in the vocabulary popup. It considers all words in the active vocabulary, including those outside the current search or category. Repeated saves count once per entry. Resetting the count retains eligibility. Start with up to ten distinct words in either mode. Confirm before replacing an unfinished round. Use **再练本组** or Enter after completion to repeat the same remaining group.
- Article matching uses the browser-normalized URL and keeps the scheme, port, path, query and original fragment. Remember Me removes only its own trailing video replay marker for matching. Two different links to the same article may therefore form separate groups. Addresses with embedded credentials are excluded.
- The word you opened uses that exact record if sampled. Other words use their last matching record in history order. Each uses its chosen sense or saved definition. A missing meaning stays empty. Switching modes preserves the selected records. Choose **开始新一轮** in practice settings to return to the full vocabulary.
- **导出 Anki** starts with all current results selected. Use **上一张** and **下一张** to check the selected cards before downloading. For a sentence or hostname match, **命中记录** identifies the same record shown by search. Its chosen sense or historical meaning, sentence and source stay together even if another example is pinned. Missing fields remain empty. Spelling matches and unfiltered words use the regular preferred example. Import the tab-separated file as plain text with Front and Back fields. Sentences and URLs each require opting in and may reveal private reading material. JSON backup is separate.
- In Settings, **Highlight due words** applies only to the current hostname. The top-level page marks up to 100 distinct due words, once each, skipping editable and code areas. Disabling the site also revokes its highlight setting.
- **每日提醒** is off by default. Enabling requests notification permission. At the selected device time the browser checks the active vocabulary and can show its due count once per local day. Click to open review. Dismissing leaves grades and future reminders alone. Other browsers and Apple devices schedule independently.
- **字幕取词** reads nearby English words from enabled, accessible subtitle or caption tracks on the current top-level HTML video page. Choose a cue and a word before saving. Lookup can send the word online. The record keeps the sentence and a timestamped page link. Opening the link attempts to seek without starting playback. Embedded frames, custom subtitle overlays, changed video order and players that strip URL fragments may prevent capture or seeking.

### Edit a learning sentence

Open a word in the toolbar popup, expand one record and choose **编辑例句**. For a record without context, choose **补充例句**. Edit directly or select a passage and choose **只保留选中部分**. The two previews highlight and then mask every whole occurrence of the word. A copy needs at least one complete match and some other letters or digits. The limit is 1,000 UTF-16 units after trimming outer whitespace. Longer originals remain available for selection.

**保存例句** adds a local copy below the original. The copy follows this record's meaning and source in daily review, retries and Anki exports that include sentences. Editing preserves the normal example order. Use **设为首选例句** to prioritize an older record. Search and webpage history keep the original text. JSON backups keep the original encounter text and also preserve local `study` preferences (pinned/edited sentences, selected senses and confirmed lemma links) so they round-trip across imports. Learning copies stay local to the browser backup and do not sync to the cloud or transfer with device-word copies.

**取消** or Escape discards the draft. **恢复原句** puts the original back into the editor. **确认恢复** removes the copy and clears its preferred-example setting if the original cannot be used for cloze. A conflicting edit from another window requires reopening the editor. A failed save keeps the draft open.

## Word dictation (source update, 2026-11-08)

- The vocabulary list header has a headphones button immediately before Settings,
  with **单词听写** as its tooltip and accessible name. It opens the existing practice tab using the
  currently selected owner. Initial account downloads/recovery still block practice;
  opening it never signs in or toggles sync.
- Exactly two modes are available: **看词跟写** (`copy`) and **模糊听写** (`recall`).
  Fresh pages default to follow-along; existing rounds retain their IDs, mode and
  progress. Switching an unfinished round still asks before replacing it.
- Both modes use the word itself as the input surface, with an invisible native text
  input for keyboard/IME access. Entered letters render sharply over the reference
  at the same character positions. Correct letters turn green. In dictation, untyped
  reference letters, IPA and meaning are frosted; entered letters and the speaker
  stay sharp. Hidden hints have no tooltip or screen-reader answer description.
  **显示提示** commits a hint before revealing the reference for the current turn.
- A wrong prefix flashes the actual entered character red and clears after 260ms;
  the same word stays current and its aggregate mistake count is retained. Completing
  the full word commits and activates the next turn atomically in either mode,
  without Enter/Check/Next. Backspace remains available. Only ASCII case and outer
  whitespace are folded; internal punctuation must match. IME Enter keeps native
  composition behavior and cannot complete a word before composition ends.
- Outside article practice, both modes display a short saved meaning and may supplement missing Chinese with
  an existing local translation-cache entry. Reads are bounded and never trigger
  provider requests. Dictation also accepts words without saved meanings because
  its prompt is speech. Examples, notes and source URLs are omitted.
- American IPA comes from the existing local query cache; missing IPA never triggers a practice network request. Starting/resuming an active turn plays
  its word using only an available local `en-US` voice. The inline speaker or Alt+P
  replays it. Missing voices show guidance; no remote voice is substituted. Pause,
  word changes and unmount stop speech; late voice callbacks cannot animate a new
  turn. The speaker's waves animate during speech, except with reduced motion.
- The page uses the same light/dark tokens and persisted appearance setting as the
  popup. The sun/moon control switches theme without discarding input. The active
  screen has compact word progress, not a time/WPM dashboard. Its segmented progress
  counts initial words answered; retry rounds are labeled separately.
- Each round randomly selects up to ten eligible words. Words with mistakes, skips
  or hints return after up to two intervening turns, at most twice. Correcting a typo
  prevents first-pass credit. No per-key log is retained.
- Completed rounds show retry/hint/assistance/interruption/skip totals and the
  remaining difficult-word list, with a button to practice those words again.
- Blur/hidden documents pause time. Escape, blur or opening Settings while a save
  is pending prevents that response from restarting input; explicit Resume is needed. Reconnecting to an unfinished started question
  marks it interrupted. Unsubmitted input is not restored. Hints commit before the
  answer appears; detectable paste/drop is assisted. Unknown saves retain one
  frozen tab request and offer explicit recovery, never automatic write retries.
- Sessions/results are local to an owner and epoch. Source changes, conflicts and
  local/remote deletions remove affected questions/attempts. Count-only updates do
  not invalidate questions. Stale tabs use revision checks; epoch recovery clears
  the old session. Clear confirmations pin their original scope and revision.
  Updates to another question preserve the current input, assistance flags and timer.
  Another tab resuming the same turn still pauses the old page, even if the turn was
  already marked interrupted.
- Nested practice data is validated before use. Damaged progress offers confirmed
  clearing without changing vocabulary. Vocabulary writes discard a damaged optional
  practice copy rather than failing the vocabulary operation; a readable revision is
  advanced so old requests cannot replay as new work. Unknown optional source labels
  in legacy definitions display as saved meanings; original export data is preserved.
- Practice never changes vocabulary counts/history/timestamps/review/outbox, nor
  calls dictionary, translation or explanation APIs. Starting a round replaces the
  prior result; replacing an unfinished round and clearing records require confirmation.
  Completed rounds discard meaning snapshots. No per-keystroke log is retained.

See [review and acceptance scope](verification/2026-11-05-typing-flow-review.md); automated
checks do not establish hosted account or physical-device accessibility acceptance.

## Magpie update (2026-10-24)

Current source supports backend Magpie translation through the `group/translator` routing group
and server-side MyMemory fallback. The new `magpie` source is accepted alongside
legacy `hermes` and `mymemory` snapshots without rewriting saved history.
Extension 0.1.2 uses `public:v3:` translation caches and displays the actual
source. Older installed clients must be updated before consuming Magpie results.
The descriptions and dated acceptance links below retain pre-Magpie context;
use the new deployment record for current host acceptance.

Selection saving updated against the working-tree source on 2026-10-15; pronunciation and lookup layout on 2026-10-10; other behavior was reviewed on 2026-09-29. This describes the current product contract and explicitly tracks differences from the original specification. Historical plans are in [archive/](archive/README.md).

## Website controls and popup geometry (2026-10-26)

Settings → Websites can disable the active HTTP(S) hostname or enable a previously disabled hostname. Matching ignores ports and keeps subdomains separate. Rules are device-local, outside vocabulary exports and account sync. File-page lookups retain their existing browser-permission boundary; site rules are unavailable there.

A disabled site closes the card, cancels delayed selection and UI waits, and blocks new page lookup/save requests in the background. Right-click lookup checks the top-level site before lookup and again before saving. A save already submitted is allowed to finish. Closing a card now releases its query subscriptions; only the last caller aborts shared HTTP work. Current service deadlines and translation recovery stay unchanged.

Unreadable/future settings pause lookups and preserve the raw value until the user confirms Restore website settings. Enabled sites are resolved from trusted browser tab metadata; webpage messages cannot change rules. Active-tab changes invalidate a pending toggle.

Popup positioning uses visualViewport bounds and a fixed-coordinate calibration element to handle translated/scaled page containers. Multi-line selections use the line nearest the release point. Interacted controls remain steady while results arrive. Page/nested scrolling retains the card; geometry events are coalesced into one animation frame. Geometry listeners/observers are removed on close/invalidation. The selection remains a snapshot; continuous live Range tracking is not enabled.

## Selection and saving

- On pages where the browser permits content scripts, selecting a single English word in reading text opens the definition card after a 120 ms debounce. Automatic lookup skips form fields, editable text, textbox/searchbox widgets and documents in design mode. The explicit Remember Me context menu remains available for supported selections. The shared [word validator](../services/word-utils.ts) accepts ASCII letters with internal apostrophes or hyphens; it rejects whitespace, numbers and non-English selections.
- English, Chinese and exact-spelling IPA share one server entry request, then display independently. Missing fields use the existing online fallbacks. Fresh cache hits stay local; uncached selections send the word to the self-hosted API.
- The button loads the saved count for this word, then displays confirmed write results. While saving, a spinner replaces the bookmark in the same icon slot and further clicks are blocked. Success shows a solid bookmark and keeps the button disabled until a new selection opens a card, including after closing and reselecting the same word. Retrying definitions does not reset this lock or cancel a pending save. Failed writes keep the count unchanged, restore the outline bookmark and allow a manual retry; they never retry automatically. Stale reads and replies from an earlier card cannot overwrite the active card's confirmed count or save state.
- Reviewed Remember Me lookup remains exact-spelling only, on the server. WordNet then handles supported regular suffix candidates; the selected spelling and any definition base form stay distinct.
- Repeated selections reuse one Vue application inside a closed ShadowRoot, preventing ordinary host-page DOM traversal of saved encounter text and URLs. Only the latest lookup may update its definition or error. Escape, the close button and deliberate outside clicks dismiss the card. Page scrolling, internal scrolling and drags starting inside the card do not dismiss it. A new selection replaces the lookup. Selection text/context/URL/position are captured on mouseup; closing cancels delayed opening.
- The bookmark counter sits beside the word in a persistent header, with pronunciation beneath the word. Expand the Records row after the definitions, then a numbered entry to view its sentence, timestamp (including seconds) and source URL. These record numbers reflect retained history order, not the resettable count. Up to ten entries are shown at a time, with Show more records for older entries. The card is up to 420px wide and 480px high, constrained by the viewport; its reading body scrolls independently. After pointer entry or keyboard focus, result growth keeps controls in place.
- The page card and vocabulary reading view label US/UK IPA with United States / United Kingdom SVG flags (including country names for screen readers and accent tooltips), with a small, borderless speaker icon immediately beside each available transcription. Exact selected spellings are read from separate server-provided and cached IPA data, independently of definition/translation availability; WordNet itself still has no phonetics. Source variants are preserved, some words have only one accent, and missing transcriptions are not invented. General saved/provider IPA is a fallback only for the matching spelling. Failed IPA loads offer retry and late results cannot replace a newer word's data; no history or backups are rewritten. Each icon uses an exact `en-US` / `en-GB` speech-synthesis voice, preferring a device voice. Missing voices are disabled with system guidance; a different accent is never substituted. Nothing plays automatically. The speaker remains visible during playback; its two sound waves animate after speech starts and return to idle on completion, stop, error or timeout. Reduced-motion users keep the active highlight without animation. Clicking the active icon stops playback; switching accents, changing words, closing and unmounting stop the prior playback. Speech failure/timeout is retryable (eight-second limit). Playback speaks the selected word without recording an encounter; the system voice may choose a different variant from the IPA list. See [sources and coverage](dictionary.md#pronunciation).
- Word-list membership below the pronunciation header appears as separate bordered tags (for example, 四级, 六级, 专八, 托福, 雅思). Tags have spacing and wrap onto additional lines when needed, in both themes and the vocabulary reading view. Their shared styles are injected into the page card’s closed ShadowRoot.
- Query data is cached separately from saved vocabulary, capped at 5,000 words / 20 MiB payloads. Saved definitions remain readable offline; uncached new words require connectivity. See [dictionary.md](dictionary.md).
- Context extraction uses the surrounding block rather than an inline link/emphasis/span and calculates the actual selected occurrence with DOM ranges. Ordinary sentences up to 1,000 characters are retained whole; longer text is bounded around the occurrence. Preformatted code preserves the complete selected line up to that bound. See [the extractor and tests](../services/context-extractor.ts).

Chinese translation text in the page card and vocabulary reading view displays bracketed numbered pinyin with tone marks (`hong3 pian4` → `hǒng piàn`). The formatter supports neutral tones and explicit `ü` spellings, preserves ordinary numeric text and traditional/simplified variants, and never interprets provider/imported markup. Raw translations, caches, historical snapshots and exports are retained unchanged; existing data receives the formatting when displayed.

## Right-click shortcut

- Remember Me is registered for text-selection context menus on HTTP(S) and file pages (file access still requires browser permission). It is excluded from browser-internal and extension-management pages. With no selection it is not offered. With an invalid selection it may be visible, but clicking it reports an error without a dictionary request or storage write.
- With a valid word, the handler first captures context from the clicked frame, then retrieves a definition and saves the word. A missing page connection prevents lookup/save work. Local feedback builds attempt one targeted script reinjection before reporting the limitation; release builds ask the user to refresh the page.
- Messages target the clicked frame, and history uses its URL when available. If an error cannot be shown inside the page, the toolbar icon shows `!`; hovering it reveals the error and next step. A completed save whose page notification fails instead shows `OK` and the saved count. Notification failure never retries a save. The status clears on the next context-menu action in that tab.
- Restricted pages and pages without a content script cannot be assumed to support context extraction or notifications. Opening the Chrome extension error page displays past errors; it is not a supported page for testing word selection.

## Vocabulary and backups

- The toolbar popup lists saved words with a brief definition and count, initially sorted by count. Search matches spelling first, then saved sentence text or HTTP(S) hostnames, case-insensitively. A history match previews the latest hit and opens it first with its original record number. Spelling hits open the normal reading view. The sort control can switch to last-updated time. Settings includes import/export.
- Above 100 words the list uses fixed-height virtual rows. Details and long histories are outside that virtual list, so scrolling inside a definition cannot remove it. Returning to the list restores its position; replacing/sorting/filtering the list starts at the top. Delete confirmation stays outside translated rows, initially focuses Cancel and supports Escape.
- Saves from pages and the context menu, imports, deletes and resets share the background's operation queue. Reads and exports wait for earlier queued operations. A failed operation reports an error and does not block later requests.
- Deletion requires confirmation; cancelling preserves the word. Reset sets count to zero and retains history. Count therefore need not equal history length.
- Export downloads a JSON array of all entries, including contexts, full source URLs, and an optional `study` block when an entry has local study preferences (pinned/edited sentences, selected senses, or confirmed lemma links). Entries without study preferences keep the exact legacy shape. Treat exports as potentially sensitive browsing data.
- Import validates the entire input (including strict `study` schema and prototype-pollution checks) before writing and merges by normalized word. Older JSON backups without `study` remain fully compatible. Existing counts are added and histories concatenated and sorted, while imported study preferences map onto their imported encounters and stay out of cloud sync operations. Reimporting the same file adds it again; import is not idempotent.
- History text, including imported markup, is rendered as text. Matches are highlighted with `mark` elements. Only HTTP(S) source URLs become links; other URL strings remain visible as text.

## Appearance

Both the toolbar and page card use the selected Paper & Sage layout: paper-white/sage in light mode, with a Codex-inspired neutral charcoal palette in dark mode at the user's request. Dark surfaces use `#1e1e1e` / `#29292a`, gray-white text and `#303030` selections; buttons, highlights and overlays share the neutral palette. Errors retain a distinct red tone. Settings → Appearance selects System / Light / Dark and persists the choice separately from vocabulary, syncing to open extension surfaces. The vocabulary header has a single Settings gear; inside settings it becomes a back button and Setting title. There is no separate theme shortcut or footer selector. New installations and an existing saved System preference follow the OS/browser media preference until manually switched; the webpage's own theme is not inferred. Word headings use a local serif font; UI controls use the system sans-serif stack. Imported text and examples remain literal text, including highlighted matches.

## Original specification differences requiring a product decision

These are documented gaps, not claims that the original requirements have passed. Preserve current behavior until a task explicitly resolves the relevant gap.

| Original expectation | Current implementation | Decision needed |
| --- | --- | --- |
| Requirement 1.1 allowed one or more words | Selection and context-menu lookup support one word | Add phrase lookup or formally narrow the requirement |
| Requirement 8.5 showed the menu only for valid English words | Menu is offered for selected text; validation happens on click | Retain click-time validation or design and verify browser-specific visibility behavior |
| Design allowed saving after a dictionary 404 | The page's bookmark counter records the word/context regardless of lookup; the context-menu shortcut still requires one source to succeed | Decide whether the context-menu fallback should also record without a lookup result |
| Legacy storage vs account storage | Account/local partitions now use IndexedDB; original `local:words` is retained | Compatibility is covered by disk/mock/HTTP fixtures; real browser upgrade acceptance remains required |
| Design promised optional URL recording and exports without sensitive data | Full URLs and contexts are saved and exported | A privacy control would require new UI and behavior; it does not exist today |

The shared Node/SQLite API, browser account synchronization and native Apple clients are implemented. Browser and Apple clients share the review schedule. Hosted and installed-client acceptance and the full website remain unfinished. Static designs under `frontend/designs/` are references.

## Cloud account behavior

Right-click lookup saves belong to the vocabulary selected when the operation
starts. Switching vocabularies, including switching back before lookup finishes,
rejects the old save with retry guidance instead of adding to another partition.
Pausing sync alone does not cancel the save.

New account copy/import histories are split by both event count and UTF-8 request
size. If an individual entry or history cannot fit, the complete account mutation
is rejected before persistence. The user can keep/export it in local vocabulary
or reduce its definition before a new account copy/import. Previously frozen
oversize requests are retained; use explicit archive/cloud recovery rather than
expecting the update to change an already-submitted request.

The current source enables `ACCOUNT_SYNC_ENABLED=true` after local session and migration tests. The gear opens Settings with embedded GitHub sign-in and synchronization controls; the initial vocabulary view still has no connection banner or API address input. GitHub sign-in checks backend support for recoverable refresh and refresh-authenticated logout. Existing published packages may still have account controls disabled.

Signing in verifies the GitHub username, selects the account vocabulary, enables synchronization and downloads account words into the main list. Reopening the popup refreshes the connected account; an explicit pause or recovery pause is preserved. Pausing sync keeps downloaded account words visible. Sign-out returns to the separate device vocabulary.

Add device words to account downloads the account state and previews each device word, count and history size as Copy or Skip existing, preserving the current sync setting. Existing normalized words or lifecycle IDs are skipped without adding counts. Confirm copy names the target GitHub account and retains the anonymous original. Confirmed new words sync automatically when sync is enabled; an existing pause remains paused. Account/vocabulary changes or a background restart invalidate the preview; retrying a confirmed preview cannot duplicate its copy. Very large downloads may require Preview again until paging completes. Browser exports remain legacy arrays with local context/URLs.

Refresh intents survive response loss, failed credential persistence and restart. The server permits the exact retry for up to 24 hours while the successor remains active; after that, sign in again. Disconnect clears local credentials and uses the refresh credential to revoke the device even if access expired. Offline disconnection reports that server revocation was not confirmed.

Lookup uses an internal fixed HTTPS gateway and persistent private connector. Connector restarts retain the hostname. Fresh cache hits remain local; uncached English, Chinese and IPA query the service without login. Source attribution identifies Magpie, legacy Hermes, MyMemory, WordNet or Free Dictionary. Hosted OAuth and public account routing still require separate deployment and installed-client acceptance; local feature enablement does not establish those results.

### Account settings presentation

The gear opens one settings page directly. Its fixed header replaces the brand
and gear with a back button and “Setting”; Escape/back restores the previous
list or reading view and keyboard focus. Appearance, account, synchronization,
device-word import, backups and privacy/support remain on the same scrollable page.

The account section shows the verified GitHub username and a “View account words”
row with the available word count. This opens the complete vocabulary list,
clearing any old search or reading selection. The count includes saved account
words whose uploads may still be pending; it is not an upload completion count.
The list refreshes after account actions and every five seconds while the popup
is visible, without resetting scroll when data is unchanged.

Cloud sync is an accessible switch reflecting the confirmed setting. It is
disabled during a request and when recovery is required before enabling. Failed
requests restore the confirmed status. Sync now is unavailable while paused;
uncompleted sign-in offers Retry sync. Status distinguishes downloading, pending
uploads, paused, up to date and attention required.

**Source privacy** appears below Synchronization once signed in and defaults to
off on every device. Enabling **Sync encounter contexts** includes trimmed
encounter sentences in synced records; **Sync source URLs** requires context
sync and sends only HTTP(S) addresses without embedded credentials. **Sync
existing sources** backfills enabled fields for already-synced cloud encounters
via `enrichSource`, and **Clear uploaded sources** removes uploaded contexts and
URLs from the cloud while pausing sync and keeping local copies intact.

There is no “Use local vocabulary” switch. Device words saved before sign-in
are offered through “Add device words to account” with a preview and confirmation.
Opening that preview focuses it inside the scrollable popup. Recovery and sign-out
remain explicit actions; copy/recovery confirmation and original-data retention
are preserved.

## Sentence explanation (released 2026-10-27)

Release 0.1.5 displays Explain this sentence only after the personal lookup service reports a compatible enabled capability. User consent remains off until accepted. Before first use, the card asks permission to send this word and its original sentence to the translation service/model provider. Cancel sends no context; later explanations still require an explicit click. URL, title, full page and saved vocabulary are excluded.

Results show contextual meaning, sentence translation and an optional usage note as literal text, without a provider/not-saved footer. The first-use consent still explains transmission and temporary storage. They remain separate from definitions, recording and exports. Closing/changing the card, selecting Cancel explanation, disabling the site or disabling sentence explanation in Settings clears the relevant presentation/subscription; another active caller can retain shared work. Errors allow manual retry without changing count/history. Capability errors/off hide the entry; server-side disable also rejects actual requests. No automatic explanation retry or MyMemory fallback is used.

PR 7 additionally passed eight bounded live-model samples, public off/on checks and an exact-ZIP finance/river explanation flow. The published policy describes local metadata and upstream retention limits; no zero-retention claim is made. These samples are not a general accuracy or availability guarantee. See the 2026-10-27 release record for the remaining native-device checks.

## Reviewed dictionary snapshots

Reviewed entries show bilingual examples without dictionary/provider source footers.
The selection card, vocabulary detail and history translation share this presentation. The compact approved entry's full senses are available in the scrolling
card; legacy/WordNet card previews retain their existing limits. A published server hit
precedes an older online translation cache. It does not rewrite a saved encounter.
Definitions retain source/version/hash metadata through save, reset and export.
See [dictionary coverage and review limits](dictionary.md#reviewed-remember-me-catalog).
