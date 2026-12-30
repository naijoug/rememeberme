# Apple clients

## 日与夜 · 0.3.0

**今天** shows the actual due queue and available new cards. Use **我的词库** to search by word, note, saved sentence or URL. Choose **浏览器摘录** to group saved HTTP(S) records by source and practice one page. The app reads saved text only. Whole articles are not downloaded. Use **原文精读** for the annotated sample or start from an excerpt. The dictation, rewrite and dialogue screens play system speech on request. Reference sentences in the three dialogue scenes are local examples, not remote grading. Fira Code and its license ship with the app.

Settings → 通用 offers light, dark, system appearance and the reading text size. On Mac the sidebar and top toolbar lead to the same library, data tools and study actions. On iPhone use the top-left menu for all exercises. The home page offers sample material even with an empty library. The [day and night sketches](Packages/RememberMeUI/Sources/RememberMeUI/Resources/Artwork) ship with both Apple clients.

## macOS automatic updates

The Mac release app provides **Check for Updates…** in its menu and **Settings → Updates**.
Automatic checks are enabled; automatic download/install is optional. Signed
GitHub releases are downloaded and installed by Sparkle, preserving data outside
the application bundle. Existing older apps need one bootstrap installation.
The local Debug app disables Sparkle. To build a signed universal update without
publishing, run `python3 frontend/apple/scripts/package-macos-update.py` from
the repository root. It uses the shared Apple signing configuration and the
existing RememberMe Sparkle key. See [automatic updates and release commands](docs/automatic-updates.md).

## Magpie update (2026-10-24)

Current source supports backend Magpie translation through the `group/translator` routing group
and server-side MyMemory fallback. The new `magpie` source is accepted alongside
legacy `hermes` and `mymemory` snapshots without rewriting saved history.
Connected native lookup uses a `backend-v3:` cache namespace and a twenty-second
deadline; server MyMemory fallback caches for one hour. Disconnected native
lookup still uses its existing MyMemory provider. Update installed native apps
before consuming Magpie snapshots.
The descriptions and dated acceptance links below retain pre-Magpie context;
use the new deployment record for current host acceptance.

Native macOS and iOS targets now share `RememberMeCore` and `RememberMeUI`. This is the implementation foundation, not the completed first release. The browser extension remains independently installed and stores its own vocabulary.

Implemented: local SQLite/Core Data repository and durable logical outbox; legacy migration/explicit merge and cancellable staged publication; complete backup export and anonymous merge/replacement restore with conflict preview; shared native adding/editing, literal history and pagination, reset and confirmed deletion; bundled WordNet and independent English/Chinese providers; review-v1 queues/events with durable daily admission limits; appearance and opt-in local reminder settings. No production vocabulary is seeded or read from Chrome.

Use **今天 → 开始复习** or the **今日复习** toolbar button (Command-Shift-R on Mac). Cards can show an original sentence with the word masked, or the word and its context. Meanings and notes stay hidden until reveal. Space reveals and 1/2/3 answer Forgot/Fuzzy/Remembered. The view shows due reviews, the remaining daily new-word allowance, committed answer totals for this session and the last answered word’s next review time. Review schedules persist; the session summary resets when the view closes. To bring in extension words without a working account connection, export JSON from the extension and use 更多选项 → 导入浏览器词库; this is an explicit import, not continuous sync.

The iOS Share Extension and main-app draft confirmation path are implemented and buildable; App Groups signing and real host/device sharing are not yet validated. Interrupted imports have a durable plan and Resume/Discard/Cleanup UI; existing-store copies and inactive-generation cleanup run in bounded chunks. Account ownership, vocabulary selection, sync/conflicts, epoch recovery and online account-backup merge are connected. Real Swift/URLSession-to-local-Node/SQLite integration passes with separate synthetic stores, including interrupted epoch/backup recovery. Source consent/backfill and explicit uploaded-source removal are implemented with persistent retry fencing. Hosted/signed-device sessions and complete large-store/device acceptance remain unfinished. Connected Chinese lookup uses the authenticated backend Magpie translator group with a separate persistent cache; disconnected lookup retains MyMemory and historical Hermes snapshots remain valid. The 2026-10-26 installed-client record verifies a Mac/Chrome synchronization round trip. Signed iPhone, real notification delivery/launch routing and remote CI remain separate acceptance items; historical domain-filing blockers must not be treated as the current Mac sync result.

## Local iteration

From the repository root, run these commands in separate terminals when working on both platforms.

```sh
frontend/apple/scripts/local-run.py mac --watch
frontend/apple/scripts/local-run.py mac --fixture
frontend/apple/scripts/local-run.py ios --fixture
frontend/apple/scripts/local-run.py ios
```

`mac` builds and opens a Debug app once. `mac --watch` repeats after edits to the Mac app, shared Swift packages, project, configuration or bundled dictionary. Stop watching with Control-C. The local Mac build uses its own sandbox, Keychain service and bundle ID `com.rememberme.app.mac.local`. It opens with Sparkle disabled. Builds are under `frontend/apple/.qa/` in this checkout. The optional --fixture flag launches a fresh synthetic bank entry in a UUID test store with networking and the updater disabled. Mac fixture builds have a separate sandbox and identifier so they do not close the regular development app. The simulator command reuses a booted iPhone if available. Select another with `ios --udid SIMULATOR_UDID`.

For vocabulary sync, sign in with the same GitHub account in the extension Settings, Mac Settings → Account, and iOS Options → Settings → Account. Use the account word list. After saving a word elsewhere, foreground the receiving Apple app or use **Sync now**. If sync was paused, resume it. Copy pre-sign-in device words only after reviewing **Add device words to account**. Use the [mixed-client test](docs/testing.md#browser-and-apple-sync) for repeatable testing with synthetic words.

For a physical iPhone, copy `Configuration/Signing.local.xcconfig.example` to the ignored `Configuration/Signing.local.xcconfig`. Set the personal development team, registered base app ID and shared App Group. Both the base ID and its `.share` extension ID need matching profiles with that group. With the paired phone connected, unlocked and in Developer Mode, run `frontend/apple/scripts/local-run.py device --udid PHONE_UDID`. An existing local signing configuration can be passed with `--config PATH`. The command builds, installs and launches with the selected profiles.

## Build

Open `RememberMe.xcodeproj`, select `RememberMeMac` or `RememberMeiOS`, and build. Minimum deployment targets are macOS 14 and iOS 17. Shared schemes and the project are checked in. Core/UI packages remain local; the macOS Xcode target pins Sparkle 2.10.1. First-time app builds need access to its GitHub package and binary artifact.

The macOS app is named **RememberMe** in the menu bar and window title, and builds as `RememberMe.app`. Its Xcode target and scheme remain `RememberMeMac`.

The authoritative project configuration is `project.yml`. If target configuration changes, regenerate the checked-in project with XcodeGen 2.44 or later:

```sh
cd frontend/apple
xcodegen generate
```

Command-line builds use disposable output:

```sh
xcodebuild -quiet -project RememberMe.xcodeproj -scheme RememberMeMac -destination 'platform=macOS,arch=arm64' -derivedDataPath /tmp/rememberme-mac-build CODE_SIGNING_ALLOWED=NO build
xcodebuild -quiet -project RememberMe.xcodeproj -scheme RememberMeiOS -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/rememberme-ios-build CODE_SIGNING_ALLOWED=NO build
```

Unsigned builds verify compilation and simulator development only. Select your own signing team in Xcode before physical-device installation; no team or account identity is hardcoded in this repository.

## Storage and safety

The default app creates `RememberMe/vocabulary.sqlite` under its own Application Support directory. Sandbox-signed builds use their app container. The personal Developer ID package uses the same unsandboxed user Application Support location as the ad-hoc 0.2.0 distribution. Each platform starts with an empty anonymous vocabulary. Explicitly select a user-exported JSON to import; development tests use synthetic temporary stores.

The programmatic `StoreModelV1` through `StoreModelV4` are versioned in source. V2 adds indexed review-query fields and admission records; V3 adds durable captures; V4 adds operation sequence columns and generation-scoped sync records. Known old models migrate into a separate store, preserve a coherent `pre-upgrade-recovery.sqlite` copy, then replace the active store. Unknown models fail without discarding the database. Domain code returns value types; one actor/private context owns writes and is shared across app windows. Entry changes, events, quota admission and logical operations commit in the same store save. Import candidates remain invisible until the active pointer and published batch state commit together. Successful imports prune older scratch generations while keeping the current state, latest pre-publication recovery point and any in-flight sources/candidates.

Private recovery plans live beside the store under `vocabulary.sqlite-import-plans/<owner hash>/`. They may contain sensitive vocabulary/history and logical operations; they are neither user backups nor synchronized data. New plans use streamed JSON records plus a SHA-256 receipt; older complete-JSON plans remain readable. Startup only lists interrupted jobs; it never automatically publishes them. Resume uses the original plan and operation IDs, while a changed vocabulary requires a fresh preview. Original input files are never modified by discard/cleanup.

Backups retain potentially sensitive contexts/URLs, but omit credentials, sessions, pending requests and sync checkpoints. Count reset retains history. Text is rendered literally; only HTTP(S) history links are navigable. Deletion asks for confirmation.

Apple apps package WordNet from `backend/resources/dictionaries/wordnet`, including metadata and licenses. English local misses use Free Dictionary API. Connected Chinese lookup uses the backend translator and disconnected Chinese lookup uses MyMemory; only the lookup word is sent. Opening saved words does not make requests or change definitions; lookup/refresh results stay in the editor until explicit Save. See [behavior](docs/behavior.md) for the exact boundaries.

See [source privacy and local acceptance](docs/verification/2026-10-09-source-privacy.md), [staging/device setup](docs/staging-device-acceptance.md), [testing](docs/testing.md), [shared contracts](../../contracts/README.md) and the [implementation plan](../../docs/apple-clients-implementation-plan.md).

## Add a word from a screenshot on Mac

Bring the text you want to read into view behind RememberMe, then choose **更多选项 → 截图取词…** (Command-Shift-K). Allow screen recording if prompted. RememberMe hides its windows while you drag across a sentence in the system selector. Press Esc to cancel. If permission is denied, enable RememberMe under **System Settings → Privacy & Security → Screen & System Audio Recording** and reopen the app if required.

Vision recognizes English on this Mac. Correct the original sentence, choose or type one word in it, then select **Confirm word and sentence**. You can now look up the word, add a meaning manually or save it without a definition. Only **Save** adds it to your current vocabulary. Lookup can send the word online and account vocabulary can sync as usual. The screenshot is temporary. The sentence stays in the local capture source and complete backups. See [behavior](docs/behavior.md#macos-screenshot-capture) for the privacy boundaries.

## iOS sharing setup

`RememberMeShare` is embedded in `RememberMeiOS`. Both use `Configuration/SharedCapture.entitlements` and the `REMEMBERME_APP_GROUP` build setting. The default `group.com.rememberme.app` and bundle IDs are provisional development identifiers, not evidence of registration. Before signing/installing, choose an authorized team and configure an App Group available to that team, keeping both targets on the same value. No group or provisioning has been registered automatically.

The extension accepts only host-provided text or URL, explicitly saves an immutable draft file, and finishes without network access or launching the app. On startup/foreground, the main app commits the draft to Core Data before acknowledging the shared file. Shared drafts remain pending until the user chooses a word and confirms; counts/history do not change merely from sharing. Capability failure reports a Paste/JSON-import fallback instead of falsely reporting a saved draft. Pending captures are not part of vocabulary backups; confirmed capture origins are retained in complete backups and lost in legacy export.

## Native account connection

macOS Settings opens inside the main window, with Account selected first and General (appearance/reminders), Data and Backups, Privacy and Updates sections. The sidebar Settings button, Options → Settings and Command-comma all open the same page in the active window. The settings sidebar replaces the vocabulary tools. Back to vocabulary returns to the previously selected word. Account shows GitHub identity, available account word count, sync status and a device-word import action. Advanced source sharing is collapsed. GitHub sign-in uses the built-in `https://rememberme.couplelabs.cn` origin; an existing saved origin remains respected. No API-address field or anonymous/account library switch is shown.

PKCE verifier/state and callback validation still run through `NativeSession`; credentials stay in a per-origin Keychain item. Successful sign-in automatically selects the account vocabulary, downloads its words and enables sync after capability/recovery checks. Reopening an already selected account preserves an explicit pause. Cached words stay visible while paused or offline, and incomplete downloads offer retry. Sign-in never copies pre-sign-in device words.

Add device words to account previews copy/keep/associate/replace/separate-word choices. Sync pauses for the core's ownership preview/publication boundary. Cancelling restores the previous sync setting; confirming adds the selected words and immediately starts synchronization. The original device vocabulary remains available after sign-out. Reopening the preview defaults previously copied entries to keep on this device.

The account coordinator runs finite foreground batches on foreground entry, pending local mutations and the explicit Sync now action. Account selection is shared across windows; switching clears open details/drafts/export buffers and rebuilds reminders, while queues remain in their original account partitions. Disconnect pauses the account queue and selects anonymous vocabulary. A saved account vocabulary can be reopened offline on application restart without claiming a new account owns it. Basic conflicts offer confirmed cloud values or a separate lifecycle preserving the local snapshot. The service must advertise history-order/version and explicit-lifecycle capabilities before this development sync path is enabled. See [ownership integration evidence](docs/verification/2026-10-09-account-ownership.md).

The origin validator rejects credentials/query/fragment/path and insecure remote HTTP. Core test helpers can explicitly allow loopback HTTP; production Settings accepts HTTPS. API requests use an ephemeral session without cookies/credential caches, block redirects, bound body/response sizes and preserve structured error/conflict metadata. A shared refresh flight avoids spending the same rotated token twice; account/logout generations reject late replies.

Mac/iOS source Info.plists explicitly declare the `rememberme` callback scheme, verified in built packages. Presentation/session tests mock the system browser and use synthetic vaults/providers. A separate opt-in probe used a unique `com.rememberme.tests.<UUID>` Keychain namespace with synthetic credentials, verified write/reopen/origin isolation/remove, and removed the fixture. Actual hosted OAuth, signed device Keychain behavior and web-auth presentation remain platform acceptance work. See [native authentication evidence](docs/verification/2026-10-09-native-auth.md).

The standalone `RememberMeProbe` supports a guarded synthetic HTTP harness. [Native HTTP evidence](docs/verification/2026-10-09-native-http.md) records real URLSession/workerd/D1 refresh, shared baseline/history, response-loss/restart and conflict checks. `ServerSnapshotLoader` independently reads fixed, versioned recovery snapshots. Settings now lets users confirm cloud/local/separate-lifecycle choices into a durable candidate, rechecks the new epoch online and publishes atomically while retaining old requests in the recovery generation. Sync remains paused after publication. Current server admission IDs replace obsolete local epoch quota without replaying review events. See [epoch recovery evidence](docs/verification/2026-10-09-epoch-recovery.md).

Restore complete backup (merge) now supports account vocabulary. It pauses sending, reads current cloud versions/tombstones/history, defaults to current fields and offers selected backup fields, history association or a separate lifecycle. An unavailable account gives a cached preview without confirmation. Candidate publication rechecks relevant cloud versions/source IDs and local revision; affected pending fields cannot be overwritten. Existing queues stay separate from backup input, imported history does not increment count and historical review answers are not replayed. Sync remains paused afterward. See [account backup evidence](docs/verification/2026-10-09-account-backup.md).

## October 16 feature completion

Anonymous snapshot conflicts now support explicit skip, history association, selected count/definition replacement and separate entries. Anonymous complete-backup restore supports field selection. Both retain the preview/confirmation and durable import recovery boundary. macOS keeps Settings inside the vocabulary window and accepts a single local JSON drop into an import preview.

Foreground synchronization retries transient failures with a bounded schedule and restarts on network recovery. Original frozen requests remain unchanged. Account reminder selection is versioned on the backend and requires migration `0006_reminder_device.sql` plus `reminder-device-v1`; this is prepared and locally tested, not deployed by this change. Permission, actual notification delivery, signed sharing and hosted two-device OAuth/sync remain acceptance items. See [October 16 verification](docs/verification/2026-10-16-gap-closure.md).

## PR 7 candidate accessibility checks (2026-10-27)

The original-sentence review candidate passed actual Mac keyboard/reveal/count checks and the iPhone-simulator light/dark accessibility audit. Supporting labels and button tint now have stronger contrast; accessibility text sizes use a scrollable title and stacked statistics/answer controls. Shared definition-source labels use the same readable supporting color. Swift package tests and final Mac/iOS candidate builds passed. These checks do not constitute an iPhone device signing or native distribution release; see [PR 7 evidence](docs/verification/2026-10-27-pr7-accessibility.md).
