# Remember Me browser extension

## Review and practice (current source)

- Open **今日复习** to review due words, or **原句填空** to recall a word from a saved sentence. Reveal the answer and grade it to update the schedule. In Settings, enable **每日提醒** to receive a daily due count on this browser. Notifications require permission.
- At the end of a review, **再练** lets you try the words you graded **忘了** or **模糊** once more. You can see how many you recalled without changing their schedules.
- Search by word, sentence or source hostname. Use **筛选练习** to practice the results, today's saves or words from one site. **导出 Anki** lets you preview each selected card. For a sentence or site hit it uses that specific record. Sentences and URLs stay out of the file unless you select them.
- To practice one article, open a word and expand its saved record. Choose **只练这篇**, then **看词跟写** or **模糊听写**. The round samples up to ten distinct words saved on that page, including words outside your current search. **再练本组** repeats the same group.
- In word details, choose **本句义项** or **设为首选例句** to customize the review card. Confirm a related form to compare the two histories. These choices stay local (outside cloud sync) and are preserved in an optional `study` block in JSON backups while keeping older backups compatible and leaving original definitions and counts intact.
- Expand a saved record and choose **编辑例句** to shorten or correct the sentence used for review. Select a passage and choose **只保留选中部分** to trim it. Check the cloze preview before saving. **恢复原句** followed by **确认恢复** removes the local copy. Search and encounter history keep the original text; JSON backups preserve both the original encounter and the local `study` copy. Anki uses the learning copy when you include sentences.
- Enable **Highlight due words** per site to mark the first occurrence of due words. **字幕取词** reads nearby captions from enabled HTML video text tracks on the current top-level page. Save a word, then open its history link to seek back on supported players. The saved sentence and URL can contain private information.

See the [feature plan](../../docs/plans/feature-priorities.md), [behavior](docs/behavior.md) and [verification guide](docs/testing.md).

## 0.1.10

Automatic lookups skip editable drafts and form fields. The Remember Me context menu provides an explicit lookup action for supported selections. An upgrade migrates existing device sessions into extension-origin IndexedDB. Word lookup and saved vocabulary remain available when the optional explanation provider is busy.

## Server dictionary and Tencent direct lookup (0.1.9)

The extension no longer ships complete dictionaries. English, Chinese and IPA share a versioned server query with a bounded persistent cache; six word-list categories use a downloaded compact catalog. Saved vocabulary and practice remain usable offline from saved data/cache; uncached new words require connectivity. The service exposes entry and catalog on the canonical Tencent HTTPS origin. See [dictionary behavior](docs/dictionary.md) and the [implementation plan](../../docs/server-dictionary-implementation-plan.md). Dated release notes below describe their own versions.


## Word dictation (source update, 2026-11-08)

Select the headphones icon (**单词听写**) next to Settings in the vocabulary popup. **看词跟写** highlights letters directly
on the word; **模糊听写** frosts the underlying reference letters, IPA and meaning
while keeping entered characters sharp. Both modes play local American speech on
start/resume and automatically continue after a complete correct word. Alt+P
replays, Esc pauses, and Alt+Right skips. Missing device voices show setup guidance.

The page follows the popup's light/dark appearance; its theme toggle persists that
same setting. Existing rounds and local history remain compatible. The active view
uses compact word progress; aggregate results appear at the end. No vocabulary
counts, history, backups or sync data are changed. See [verification](docs/verification/2026-11-08-dictation-redesign.md).

The versioned sections below describe historical releases.

## Continuous typing (0.1.7, 2026-11-05)

Open **Typing practice**, choose **Copy**, and press Enter once to start. Type directly
on the centered word: correct letters turn green, a typo flashes red and resets the
word, and completing it automatically starts the next word. There is no input box,
Check spelling button or Next-word step in Copy mode.

Previously cached American IPA appears below the word; the speaker (Alt+P) uses an available
local US device voice. Saved Chinese meanings are preferred; otherwise an existing
local Chinese translation cache may supplement the short saved English meaning.
This display never requests a new translation or rewrites vocabulary/history.

Esc pauses, Resume continues, and Alt+Right skips. Spelling remains an optional mode
with Enter to check and explicit result feedback before continuing. Existing rounds keep their mode and progress; switching away
from an unfinished round asks before replacing it. Settings holds reload and clearing.
See [interaction verification](docs/verification/2026-11-05-typing-flow-review.md) and
[visual comparison](design-qa.md). Prior 0.1.6 sections below describe the earlier UI.

## Typing practice (0.1.6, 2026-11-05)

Open the toolbar vocabulary and choose **Typing practice**. The full extension tab
supports **Copy the word** and **Spelling from meaning**, with up to ten saved words,
Enter to check, and at most two spaced retries per word. Missing meanings remain
available in Copy mode; practice never fetches new meanings or explanations.

Practice works with device vocabulary and downloaded account words. It pauses on
focus loss and restores committed progress after reload/restart. Hints, pasted input
and interrupted attempts do not count as first-attempt unassisted success. It does
not change forgotten counts, reading history, review dates or cloud outbox items.

Progress stays in this browser, outside vocabulary backups. **Settings → Practice →
Clear practice records** clears it for the vocabulary named in the confirmation.
No new permissions, backend endpoint or runtime dependency were added. See
[verification](docs/verification/2026-11-05-typing-practice.md) for the exact scope.

## Faster local translation lookup (source update, 2026-11-05)

Selection starts after 120 ms. A separate IndexedDB translation cache stores up
to 10,000 word results, with 256 recent results in memory. Magpie remains the
primary translation provider. Results are fresh for seven days (public MyMemory:
one hour); valid stale results can be displayed for up to 30 days while the open
card refreshes them. Closing/disabling the lookup cancels refresh; failed refresh
keeps the cached result and backs off for one minute. Successful refreshes do not
rewrite saved vocabulary or encounter snapshots. The old cache is read-only
migration/rollback data. See [verification](docs/verification/2026-11-05-local-translation-cache.md).

## Word translation resilience (source update, 2026-11-04)

Word translation keeps Magpie `group/translator`, with a three-second primary
budget and a four-second MyMemory fallback. Two consecutive upstream failures
open a per-process word-translation circuit for 30 seconds; one recovery probe
then either closes it or starts another cooldown. Local capacity rejection does
not trip the circuit. Successful caches retain their existing lifetimes.

The first public HTTP attempt now has nine seconds for this complete provider
chain plus network overhead. One eligible retry fits inside nineteen seconds;
service/UI deadlines remain 20/22 seconds. Structured `retryable: false` errors,
HTTP 4xx, malformed JSON and oversized bodies are not retried. These source
changes are active on the backend as of November 4; local watcher/build success
alone does not prove an installed Chrome client loaded its update. See
[implementation verification](../../backend/docs/verification/2026-11-04-translation-resilience.md)
and [production acceptance](../../backend/docs/verification/2026-11-04-translation-deployment.md).

## Sentence explanation release (0.1.5, 2026-10-27)

Current artifact: `.output/remember-me-0.1.5-chrome.zip`. Personal lookup and privacy policy use `https://rememberme-lookup.couplelabs.workers.dev`. Explain this sentence is available after compatible capability discovery, with first-use consent and a click per request. Explanation results are temporary and separate from saved history. PR 7 verified the exact ZIP, live model samples, public off/on routing and the installed local-feedback entry. Earlier version sections below are historical checkpoints.


## Account settings update (0.1.4, 2026-10-26)

Settings uses a back button and `Setting` title in the top bar. GitHub sign-in
automatically enables account sync and displays account words. Pausing retains
downloaded words; pre-sign-in device words need a reviewed copy before upload.
The popup refreshes downloaded words while open. See [verification](docs/verification/2026-10-26-auto-sync-settings.md).

## Historical first-lookup recovery (0.1.3, 2026-10-25)

A translation with a transient network/502/503/504 failure retries once within
one 19-second request budget. A stalled first attempt is cancelled after five
seconds; the retry gets the remaining time. The service/UI deadlines remain
20/22 seconds. Quota/4xx, malformed data and vocabulary writes are not retried.
Magpie uses low reasoning with an eight-second primary budget, leaving time for
the four-second MyMemory fallback. The current local feedback installation
updates in place; existing data and extension identity are retained.

## Magpie update (2026-10-24)

Current source supports backend Magpie translation through the `group/translator` routing group
and server-side MyMemory fallback. The new `magpie` source is accepted alongside
legacy `hermes` and `mymemory` snapshots without rewriting saved history.
Extension 0.1.2 uses `public:v3:` translation caches and displays the actual
source. Older installed clients must be updated before consuming Magpie results.
The descriptions and dated acceptance links below retain pre-Magpie context;
use the new deployment record for current host acceptance.

Select an English word to see a Chinese translation and English definitions, and record when you forget it. The toolbar popup provides vocabulary history, sorting, deletion, count reset and JSON backup/import. The extension uses WXT, Vue 3 and TypeScript.

Vocabulary is stored locally in account-partitioned IndexedDB; old `local:words` snapshots and legacy JSON remain retained. Selecting a word first checks the bounded query cache, then the server entry API backed by the reviewed 15,434-spelling bilingual catalog, WordNet and IPA. No API-address input or login is required. Uncached lookups send the word to the service; only missing fields use the existing public fallbacks. Chinese misses use Magpie `group/translator` with MyMemory fallback. Only the selected word is sent. Lookup and account sync use the canonical service endpoint. Neither address appears in the UI. **Settings → Account / Synchronization** provides optional GitHub login that automatically enables account sync and displays account words, along with opt-in **Source privacy** controls (off by default) for syncing encounter contexts and credential-free HTTP(S) URLs. Sync can be paused without hiding those words. Device words saved before sign-in require a separate reviewed copy; translation never enables vocabulary upload. Exports retain local contexts, source URLs and optional local `study` preferences. See [architecture](docs/architecture.md) and [privacy](docs/dictionary.md).

## Setup

Run these commands from the repository root:

```sh
cd frontend/browser-extension
nvm install
nvm use
npm ci
```

The package uses Node 22 (minimum 22.22.3); `.nvmrc` pins the tested development version, 22.22.3. If you use another Node manager, select that version before `npm ci`. Use npm and the committed `package-lock.json`. Installation runs `wxt prepare` to generate `.wxt/` types. The repository root has no Node package.

## Develop and verify

Run subsequent commands from this package directory:

```sh
npm run dev             # Chrome development, with reload support
npm run dev:firefox     # Firefox development
npm run local:start     # macOS background auto-updates for your everyday Chrome
npm run local:status    # Show local service state and paths
npm run local:stop      # Stop local updates and disable login startup
npm run dev:local       # Foreground alternative; don't run beside local:start
npm test               # Automated tests with mocked browser APIs
npm run test:watch      # Watch affected tests during development
npm run compile        # TypeScript and Vue checks
```

Choose the checks needed for a change using [testing.md](docs/testing.md). Unit/component test success does not establish installed-extension or native-menu compatibility.

For ongoing usage and feedback, follow [automatic local updates](docs/local-feedback.md): load `.output/chrome-mv3-feedback/` once as **Remember Me · Local**, then keep the local service running. Subsequent source edits update that build without reinstalling or refreshing all your tabs. This is a separate extension identity; the guide explains transferring existing vocabulary once.

## Build, load and package

```sh
npm run build          # Chrome/Edge MV3
npm run build:firefox  # Firefox MV2
npm run zip            # Chrome archive from isolated staging + extracted resource checks
npm run zip:firefox    # Firefox distribution archive
```

For a production build:

- Chrome/Edge: open `chrome://extensions/` or `edge://extensions/`, enable Developer mode, select Load unpacked, and choose this package's `.output/chrome-mv3/`. For a formal ZIP, extract it to a stable installation directory instead. Keep that same directory for updates; do not load the disposable `.output/release-staging/` build directory. The `zip` command deliberately leaves `.output/chrome-mv3/` unchanged to avoid deleting files from an active unpacked installation.
- Firefox: open `about:debugging#/runtime/this-firefox`, select Load Temporary Add-on, and choose this package's `.output/firefox-mv2/manifest.json`.

Development output paths can differ from production paths. Use the path printed by `npm run dev` or `npm run dev:firefox`; do not load stale output from the repository root. Zip commands print the actual artifact name under this package's `.output/`; names include package/version/browser information.

After updating/reloading the extension, reload existing webpages as well. Vocabulary operations now go through the background queue; old content scripts must be replaced to stop using the previous direct-write path.

Use [the browser checklist](docs/testing.md) before claiming a browser target has been verified. Selection and page notifications require pages where the browser permits content scripts. Firefox build support alone does not prove Firefox runtime behavior.

## Documentation and source map

The [project architecture](../../docs/architecture.md) covers repository boundaries and planned applications. The [extension architecture](docs/architecture.md) covers the implemented runtime, message contracts, storage ownership and external data flow.

For store submission, start with the [release preparation guide](docs/release/README.md), including listing copy, privacy policy draft, assets and outstanding publication requirements.

| Task | Start here |
| --- | --- |
| Product behavior and original-specification gaps | [Behavior](docs/behavior.md) |
| Messaging, storage, import compatibility or privacy | [Architecture](docs/architecture.md) |
| Tests and browser verification | [Testing](docs/testing.md) |
| Historical implementation context | [Archive](docs/archive/README.md) |
| Content selection / page card | [content.ts](entrypoints/content.ts), [SelectionPopup.vue](components/SelectionPopup.vue) |
| Dictionary messages / context menu | [background.ts](entrypoints/background.ts), [services](services/) |
| Vocabulary popup | [App.vue](entrypoints/popup/App.vue), [components](components/) |
| Data types and permissions | [types/index.ts](types/index.ts), [wxt.config.ts](wxt.config.ts) |

Generated `.wxt/` and `.output/` directories are disposable. Static reference designs live outside this package under `frontend/designs/`.

## Troubleshooting

- Missing generated types: run `npm ci` to prepare the package, then retry the type check.
- Development server conflict: inspect the address/port in the actual WXT output and resolve the conflicting process or configure the dev server.
- Extension does not load: build the intended target, select its package-local output, and inspect browser extension errors.
- Selection does not work: verify the extension is enabled, the page allows content scripts, and the dictionary request is reachable. Browser-internal pages are restricted.
- Do not test selection on `chrome://extensions/` or another browser-internal page. Use a normal webpage. The extension's error page contains past errors; displaying one there does not mean that page was where it originated.
- Dictionary timeout or connection failure: verify that the server entry/catalog APIs are deployed before using 0.1.9. Uncached words require the service; an old client’s packaged hit no longer proves offline availability. Fresh query caches and saved vocabulary remain usable locally. See [coverage and recovery](docs/dictionary.md).
- Page connection/notification failure: refresh the source webpage and retry. Local feedback builds also try one targeted script reinjection. If page notifications are unavailable, hover the toolbar icon's `!` badge for the error; `OK` means a save completed despite the missing page notification.
- Hot reload does not update: reload the extension or restart the development command.

## Paper & Sage interface

The popup has a searchable vocabulary list and a dedicated reading view. The header gear opens one scrollable Settings page containing Appearance, account/synchronization, local migration, Backups and Privacy & support. Appearance supports System / Light / Dark; open page cards follow the same saved preference. New installations follow the system theme until manually switched. Lookups have bounded waits and retry actions; recording a word does not depend on lookup success.

Light mode uses paper-white and sage; dark mode uses the user's selected Codex-inspired charcoal gray palette. See the [dark palette comparison](http://127.0.0.1:3937/preview/paper-sage.html?compare=codex) for the supplied reference beside the actual components.

The page card has one bookmark-and-count button beside the word. Each click adds one to the count and saves a separate encounter with the selected sentence, click time and source URL. The card stays open for repeated recording. Expand **Records**, then a numbered entry to inspect its context, exact time and full source link; the vocabulary reading view shows the same records. Long contents scroll underneath the header. Use Escape, the close button or a deliberate outside click to dismiss the card.

For UI feedback with disposable data, open the [component preview](http://127.0.0.1:3937/preview/paper-sage.html) while the local service is running. This preview does not read or write your vocabulary. Actual English, Chinese and IPA lookups use the query cache and server entry API; uncached words require a reachable product service; users do not configure its address or sign in.

Phonetic transcriptions appear beneath a word as **🇺🇸 IPA 🔊 / 🇬🇧 IPA 🔊** in the page card and vocabulary reading view. The interface uses small inline SVG US/UK flags, with country labels for screen readers and accent tooltips. IPA comes from the server dictionary or its local query cache, independently of whether WordNet supplies the English definition. Click the small speaker icon beside an accent to play it, or click again to stop. Playback uses matching browser/device voices, preferring local voices; missing voices show system guidance. No encounter is saved by playing audio. See [pronunciation sources, coverage and privacy](docs/dictionary.md#pronunciation).

## Backend connection

Build/deploy the API using [Tencent deployment](../../backend/docs/tencent-deployment.md).
The extension uses `https://rememberme.couplelabs.cn/api/v1/public/lookup/` for dictionary entries, the category catalog, fallback lookups, sentence explanations and capability checks. Caddy strips credentials and forwards these routes to the lookup bridge on port 8788. The privacy policy remains on the personal Cloudflare Worker.

Current source enables optional GitHub login/synchronization and identity/alarms permissions after local verification. The account panel displays the GitHub username and previews new/skipped device words before copying. Signing in enables account sync automatically; copying pre-sign-in words still requires confirmation. Updated backend session capabilities are required. Previously published packages may still disable this feature. Hosted OAuth/cross-client acceptance is separate from this source enablement; see [session and migration verification](docs/verification/2026-10-25-account-sessions.md). The publisher is naijoug, with GitHub Issues support. See [Chrome release materials](docs/release/README.md) and dated verification for actual acceptance results and external store steps.

## 0.1.1 popup/package recovery

The release popup bounds stalled background reads at ten seconds with retry guidance; writes are never retried automatically. Production HTML/JS/CSS are bundled and work without the local feedback server. Release ZIP generation uses an isolated staging directory and fails if any linked resource is missing. [Upgrade acceptance](docs/verification/2026-10-15-011-package-upgrade.md) verifies the old formal ZIP upgraded at the same disposable install path/profile, offline popup reloads, data retention and process restart. This does not claim Chrome Web Store delivery or protection against externally deleting an installation folder.
