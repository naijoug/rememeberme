# Apple verification

## Journal 0.3.0

For synthetic UI checks run `python3 frontend/apple/scripts/local-run.py mac --fixture` or `python3 frontend/apple/scripts/local-run.py ios --fixture`. These debug launches use new disposable stores. The Mac fixture identifier differs from the primary development and release identifiers. Do not use personal vocabulary for acceptance.

The local run passed 133 Core and 48 UI package tests. All seven UI scenarios on each platform passed across runs and targeted reruns using a disposable Mac target and iPhone simulator. These covered navigation, spell correction, review masking, account entry, recovery, editing and reset/delete confirmation, including the respective platform-specific settings and accessibility cases. Later account-preview cancellation, form associations and dictionary quiz changes were checked in package tests and rebuilt. Mixed-client HTTP checks used synthetic accounts and loopback services. The release policy suite, WordNet verification and the Sparkle fixture migration check passed.

The initial 0.3.0 ZIPs (build 4) were local test candidates. The build 4 Mac archive was Developer ID and Sparkle signed without notarization. The Mac distribution uses build 5 so Sparkle can offer it to both 0.2.1 (3) and the local 0.3.0 candidate (4). The iOS build is for the arm64 simulator. No personal install was replaced. Embedded exercise content is illustrative. No live account, hardware iPhone, microphone or host-app sharing check is implied.

Magpie compatibility adds shared-schema/legacy validation, authenticated source
decoding and backend-v3 persistent-cache checks. Native HTTP integration uses
the Magpie adapter with synthetic inference; the original Hermes unit suite is
retained. Connected translation has a twenty-second client budget so the
three-second Magpie primary plus four-second fallback can complete. Updated native
builds accept all three sources; old installed builds require an update.

Use Xcode 16/Swift 6 or later. Node commands use the extension's `.nvmrc` (currently 22.22.3). Package tests use synthetic fixtures and disposable SQLite stores; no production accounts, real vocabulary or live dictionary requests are involved.

## Browser and Apple sync

Use the Node version in `.nvmrc` and install each Node package with `npm ci` in `backend/` and `frontend/browser-extension/`. From the repository root run:

```sh
swift build --package-path frontend/apple/Packages/RememberMeCore --product RememberMeProbe
cd backend
npm run build
npm run test:browser -- ../frontend/apple/Packages/RememberMeCore/.build/debug/RememberMeProbe
npm run test:native -- ../frontend/apple/Packages/RememberMeCore/.build/debug/RememberMeProbe
```

Passing the Swift probe to `test:browser` adds a round trip through one disposable Node/SQLite account. The extension repository saves a word, two independent native stores pull it, one records another encounter and the other resets the count. Both the browser and first native store must converge to zero with both encounters retained. This exercises the shared Apple sync implementation and extension code over loopback HTTP. Browser storage is simulated. Hosted OAuth, simulator UI and physical-device installation have separate checks.

## Contracts and disk tests

From the repository root:

```sh
node --experimental-strip-types contracts/reference.ts
```

From `frontend/apple/Packages/RememberMeCore`:

```sh
swift test
```

For a restricted local filesystem, redirect compiler/SwiftPM caches and output:

```sh
env CLANG_MODULE_CACHE_PATH=/tmp/rememberme-swift-modules SWIFTPM_MODULECACHE_OVERRIDE=/tmp/rememberme-swift-modules swift test --disable-sandbox --scratch-path /tmp/rememberme-swift-build --cache-path /tmp/rememberme-swift-cache
```

`--disable-sandbox` disables SwiftPM's manifest subprocess sandbox only; it does not provide app access to production data. The packages have no external dependencies or plugins. Cache redirection avoids writing into user Library caches.

The tests verify permissive legacy data, ECMAScript normalization and UTF-8 identity, count/time precision, event identity, current/unknown count distinctions, reset retaining history, real Core Data save rollback, entry/outbox disk recovery, candidate visibility, failed publication, revision checks, partition isolation, restored history not advancing count/review, immutable event conflicts and tombstone protection. These are domain/disk tests, not simulator or device acceptance.

Additional core checks cover bundled/mocked lookup and cancellation, monotonic review versions through restore, review quota/date/DST rules, V1/V2/V3 SQLite migration into the current V4 model, incompatible-store preservation, and concurrent durable capture files with deduplicated main-app confirmation. Mocked providers do not contact external APIs.

Native authentication tests use injected in-memory vaults and mock API transports; account presentation tests also inject a mock system browser and isolated UserDefaults suites. They verify origin/callback/PKCE rules, concurrent refresh, revoked/superseded sessions and credential-storage failure recovery without opening real login or touching user Keychain items. The optional `RememberMeProbe keychain-smoke UNIQUE_UUID` diagnostic uses only a newly generated synthetic test service namespace and removes it; it is deliberately not part of automatic test suites or normal app startup. See [native auth evidence](verification/2026-10-09-native-auth.md).

Sync core tests additionally verify frozen request bytes and causal ordering, response-loss retry after reopening, multi-chunk/no-op acknowledgments, retained local edits/sources, atomic state/history cursor rollback, account identity mismatch, disabled sync, logout during submission, epoch suspension and rejected-review rollback. Coordinator tests use the real authenticated client with a synthetic `APITransport`; they do not contact the hosted API or prove hosted/native end-to-end sync. See [sync core evidence](verification/2026-10-09-sync-core.md).

Import recovery checks additionally cover copying/staging/ready-state restart, same-ID plan/chunk changes, modified vocabulary, corrupt/missing source plans, interrupted cancellation cleanup, owner isolation, old full-JSON plan compatibility and operation order in streamed plans. Pruning tests inspect actual disk row generations as well as public vocabulary/outbox results.

From `frontend/apple/Packages/RememberMeUI`, `swift test` verifies presentation models with injected temporary repositories and mock providers: backup/restore preview, list/history paging, cancelled imports, late lookup results, and share confirmation without fake history. Redirect SwiftPM/compiler caches as above if required, using a separate scratch path for this package.

Learning-model tests additionally cover reveal-before-answer, committed-only session totals/next-due receipts, unchanged forgotten counts/history, daily allowance surviving store reopening, concurrent review conflicts, changed-card revelation and bounded queues with more than 50 due words. Native UI acceptance should open the direct Learn words toolbar action, verify meanings/examples/notes are hidden until reveal, exercise Space and 1/2/3 on Mac, inspect the completion summary, and reopen to verify schedules persist while session totals reset. Build/model success does not establish keyboard routing or visual layout in the installed app.

The [2026-10-14 word learning checkpoint](verification/2026-10-14-word-learning.md) records the 24 passing presentation tests, both app builds, one passing iPad Simulator learning regression and actual Mac learning/keyboard checks with an isolated synthetic vocabulary.

Account presentation tests inject a synthetic browser/session/SyncAPI and isolated preferences. They check automatic sign-in activation/download, preserved pause on restart, offline retry, recovery fencing, cancelled device-word preview restoring sync, and explicit ownership confirmation before queueing/sending, repeated-copy defaults, switching two window models, old-scope editor rejection, logout cancellation and required-service capability rejection. Injected repository-change callbacks avoid accessing UserNotifications from a SwiftPM process. Ownership disk tests cover frozen original baselines/intents, count-preserving association, explicit separate IDs, tombstones, publication save failure/stale source and interrupted candidate recovery. These cases are listed in [account ownership evidence](verification/2026-10-09-account-ownership.md).

For real native HTTP integration, first build the standalone probe and the backend's Node bundle. From `backend/`, run `npm run test:native -- /absolute/path/to/RememberMeProbe`. It starts only random loopback listeners, applies migrations to disposable SQLite, seeds synthetic fixture credentials directly through the local test binding and runs separate Swift processes with URLSession. The script cleans its files/runtime and blocks provider outbound requests; it has no production fixture endpoint. The explicit test command uses a filesystem fixture vault instead of user Keychain. See [native HTTP evidence](verification/2026-10-09-native-http.md) for refresh/dedup/committed-loss/history/conflict/epoch scope and exact commands. Snapshot-loader tests additionally reject changed boundaries/epochs/positions and verify cancellation. Local HTTP success does not establish hosted OAuth or physical-device acceptance.

Epoch recovery tests cover candidate visibility, old private queue retention, real publication save rollback, new request IDs/current server CAS, local/cloud tombstones, missing lifecycles, immutable event conflicts, frozen plan reopening, online recheck/local-revision failure and known-server review quota replacement without answer replay. The HTTP harness additionally `_exit`s after staging a recovery candidate and resumes it in a new process with an actual online account recheck; only an explicitly chosen new lifecycle is sent after separate re-enablement. Presentation-model tests verify confirmation stays paused and another server restore prevents publication. See [epoch recovery evidence](verification/2026-10-09-epoch-recovery.md). Interrupted epoch jobs require the connected account for online recheck before publication; no job auto-publishes at startup.

Account-backup tests now cover cached/offline confirmation blocking, selected fields using current server versions, history association without count increment, immutable conflicts, deletion rules, existing outbox preservation, frozen reopening, changed cloud versions/store-save rollback and API-range exclusions. Presentation models inject the cloud service; the real HTTP harness stages/exits/reopens/rechecks a backup and verifies later history remains while count alone is restored, with no review replay. Resumed account-backup jobs recheck cloud versions before publication. See [account backup evidence](verification/2026-10-09-account-backup.md). Lookup cancellation checks use a gated provider and exact subscriber registration rather than a short timing window; cancelled callers are rejected even when a cache/reply is ready.

After building the probe, verify exit-without-teardown recovery in independent processes:

```sh
python3 frontend/apple/scripts/verify-process-recovery.py /tmp/rememberme-swift-build/arm64-apple-macosx/debug/RememberMeProbe
```

The script creates temporary directories, forces a probe process to `_exit` immediately before/after publication, then opens the store in a fresh process. The before case must have zero active words/operations, and the after case exactly one of each. It also exits during copy, during staging and after staging but before publication, then resumes each job in a new process without the original in-memory preview; the original 1 word/1 operation becomes exactly 3/3. It also compares the Swift identity report with Node-generated fixtures.

It also writes a shared draft from one process, exits the main-app drain after committing but before acknowledgment, and drains again in a new process. The result must be one pending draft, zero vocabulary entries/operations and no leftover shared file. This tests disk protocol recovery, not actual signed App Group access.

The same script freezes a synthetic account request and saves a retry/backoff, then `_exit`s without teardown. A separate process must recover the exact ID/body and retry metadata with unchanged local count. This proves wire persistence across process boundaries, without sending any network request or reading Keychain.

To check a clean-source build without relying on this checkout's generated output:

```sh
python3 frontend/apple/scripts/verify-clean-build.py
```

The script copies Apple sources, contracts and pinned dictionary inputs into a temporary tree; builds both app targets with fresh DerivedData, checks both Bundle dictionaries, runs core tests, then the separate-process recovery checks. It does not register signing identities or groups, access app user data, or run Mac UI automation.

## Native UI

From `frontend/apple`, choose an available simulator ID from `xcrun simctl list devices available`, then run:

```sh
xcodebuild -quiet -project RememberMe.xcodeproj -scheme RememberMeiOS -destination 'platform=iOS Simulator,id=YOUR_SIMULATOR_ID,arch=arm64' -derivedDataPath /tmp/rememberme-ios-build CODE_SIGNING_ALLOWED=NO test
```

UI tests launch with a unique `ui-…` temporary store inside the app container, never the normal Application Support store. They exercise manual add, record, process relaunch, reset retaining history, delete/cancel, confirmed deletion, manual definition editing, review without changing forgotten count and opening account Settings while remaining anonymous. They never sign in, request system notifications or read the App Group inbox. They do not prove native file-dialog behavior, physical-device sharing, notification delivery, account sync or VoiceOver usability.

The Mac scheme includes the same UI test suite. It may need normal local test-runner automation access and ad-hoc signing; the latest local attempt failed before running assertions with an automation-mode initialization timeout. Keep that failure separate from passing Mac compilation/presentation tests. Do not change system security permissions automatically to make the test pass.

## Performance and remaining acceptance

`RememberMeProbe benchmark PATH` generates 10,000 synthetic entries with 100,000 encounter records and imports them into a fresh temporary disk store, then appends one additional word through a bounded copy of that existing store. It reports generation/import time, append/copy time/chunk count, 30 first-page queries with p95 latency, and process peak RSS. Do not point it at a real app store. The original baseline is in [2026-10-08 foundations](verification/2026-10-08-foundations.md); current recovery/streaming results are in [2026-10-09 import recovery](verification/2026-10-09-import-recovery.md).

The search budget is p95 <= 300 ms after debounce. The initial Mac debug fixture budget is <= 90 seconds generation/import and <= 512 MiB peak RSS. This budget includes fixture generation; it does not establish existing-store import or iPhone performance. Re-measure release builds, candidate copies over an existing large vocabulary, history paging, actual UI scrolling and target iPhone memory before release.

Follow the implementation plan's remaining physical-device, lookup, backup UI, Share Extension, sync, review/notification, upgrade migration and accessibility acceptance. Do not mark them complete from compilation or domain tests. Run browser-extension checks only when its affected source/contracts change.

Check packaged dictionary integrity before builds and on their Bundle paths:

```sh
python3 frontend/apple/scripts/verify-dictionary-assets.py
python3 frontend/apple/scripts/verify-dictionary-assets.py /tmp/rememberme-ios-build/Build/Products/Debug-iphonesimulator/RememberMeiOS.app/wordnet
```

Share Extension/device acceptance remains required: provision both app and extension with the same available `REMEMBERME_APP_GROUP`, then share text and URL-only payloads from real hosts with the main app closed; verify inbox acknowledgment, confirmation, duplicate delivery, disk failure and capability failure. No registry or signing team has been selected by the automation.

## Source privacy and current local acceptance

The [2026-10-09 source privacy checkpoint](verification/2026-10-09-source-privacy.md) records 119 core, 20 presentation and 32 API tests, real local native HTTP removal/backfill/restart checks, the four passing iPad simulator UI cases and manual Mac keyboard/AX evidence. Source removal freezes an idempotent request before I/O and blocks sending on unknown outcomes; test re-enable plus old frozen/unsubmitted source intents as well as explicit new backfill. Account/snapshot recovery rechecks the source revision.

`RememberMeProbe sync-benchmark /tmp/rememberme-sync-benchmark-NEW/store.sqlite` requires a new synthetic directory and measures 10k-word/100k-history outbox setup, status/first-wire/retry latency, exact request recovery after reopen and peak RSS without network. Paging/database-count optimization reduced retry p95 from 7183.5 to 32.7ms in the observed Mac debug run. Neither benchmark proves full hosted throughput or physical-device acceptance. Use [staging/device acceptance](staging-device-acceptance.md) for the unfinished signing/OAuth/share/notification/accessibility and large-store device checks.

## Tencent/Hermes checkpoint

Run the core and presentation suites, then `npm run build` and
`npm run test:native -- /absolute/path/to/RememberMeProbe` in `backend/`.
Backend translation tests verify an authenticated word/target-only request,
malformed/unexpected-source rejection, provider/account-separated persistent
cache and both legacy translation sources. Synthetic protocol providers do not
verify the installed Hermes service. Mac compilation does not prove a hosted
login or installed app sync. See [deployment status](../../../backend/docs/tencent-deployment.md).

`BackendTranslationTests` also verifies authenticated server-side `mymemory` fallback, while rejecting unknown sources. This compatibility update does not route native English/disconnected Chinese requests through the server; those retain their existing provider paths. Backend fallback deployment requires updated clients; older installed native builds only accept `hermes` from the translation route.

## October 16 feature closure

The source-choice tests exercise count-preserving history association, distinct same-text events, source aliases, stable separate lifecycle IDs, explicit skip, field selection, ready-state reopen/publish and repeated-source suppression. Anonymous restore tests retain unselected notes/later history and reject tombstone resurrection. Presentation tests exercise JSON drops into preview without saving and source-choice confirmation.

`ForegroundSyncSchedulerTests` inject network changes and sleep gates to verify bounded retries, cancellation on background/disable and a fresh flight after network recovery. No machine network settings are changed. Existing core tests verify durable wire bytes/IDs/backoff across restart. Reminder tests verify authenticated-device selection, compare-and-set handoff, stale reclaim/release rejection, independent accounts and revoked-session rejection. Presentation tests reconcile committed-but-lost replies and another device's newer selection. The native HTTP harness now runs claim/handoff/fresh-process read/release through Swift and the real Node/SQLite API.

Use `npm test` in `backend/` for the API/gateway Vitest suite, including the lookup bridge tests that need local loopback permission. `scripts/cloudflare.test.mjs` uses Node's test runner (`npm run test:cloudflare`) and is excluded from Vitest discovery. Keep runner/environment failures distinct from API assertions. See [gap closure evidence](verification/2026-10-16-gap-closure.md) for commands, counts, failures and device limitations.


## macOS account settings update (2026-10-26)

See [the settings verification record](verification/2026-10-26-account-settings.md).
Account settings now starts with GitHub login using the built-in service, and
successful login activates account vocabulary and sync without a second selection.
Presentation tests use synthetic sessions/stores; they do not open hosted OAuth.
The shared iOS settings assertions now expect Sign in with GitHub without an API
address or anonymous-vocabulary controls. Building iOS is not executing those UI tests.


## macOS screenshot capture

From `frontend/apple/Packages/RememberMeUI`, run `swift test --jobs 2 --filter screenshot` on Mac. `ScreenshotTests.swift` injects permission and selector responses and draws text into an in-memory bitmap for Vision. It checks cancellation and private temporary-file removal, blank results, word/sentence validation, explicit word-only lookup with a mock transport, local source retention, duplicate rejection, account wire privacy with source sharing on and owner changes during a draft. These tests use disposable stores and never invoke the live selector.

Separate interactive acceptance requires a disposable vocabulary and a screen containing only synthetic text. Check the Options menu and Command-Shift-K, denial and retry in System Settings, app hiding and return from another app, multi-display selection, Esc, sheet cancellation, closing a window mid-request and switching accounts in a second window. Correct a misread sentence, select a single word, confirm, edit again, then save without lookup. Check Shared source, empty Records and an unrecorded count. Verify selector behavior separately for sandboxed and unsandboxed builds. Unit tests and unsigned builds do not establish those results.

## macOS updater

The Mac target pins Sparkle through Xcode; shared SwiftPM tests stay independent
of that dependency. The updater is disabled for disposable UI-test stores and the local
development bundle. Run `python3 frontend/apple/scripts/test-macos-update.py`
from the root for synthetic release-policy checks. Use `--developer-id` on
the fixture below to exercise the transition from an ad-hoc installation.
Run the real signed-update fixture in `scripts/verify-macos-updater.py` as
documented in [automatic updates](automatic-updates.md). It tests discovery,
download/install, current-version handling, unavailable feeds and signature
rejection without touching an installed app or real vocabulary. macOS universal
release builds and iOS compatibility builds are separate checks. See the
[executed record](verification/2026-10-26-auto-updates.md).

## Original-sentence review (2026-10-26)

`ReviewCardContentTests.swift` covers literal whole-term matching, the 20-encounter limit, bounded display, historical/current/absent meaning, unsafe URLs, readable fallback after history failure, changed-source concealment and stale/closed-view reply isolation. Existing ReviewModelTests retain reveal-before-answer, count/history invariance, quota persistence and conflict checks.

The targeted iOS UI case `testOriginalSentenceReviewHidesMeaningUntilRevealAndPreservesCount` uses a DEBUG-only, UUID-guarded disposable store. It verifies the original sentence before reveal, absence of both meanings in the accessibility tree, the saved encounter meaning after reveal, and unchanged forgotten count/history after answering. The fixture is never seeded in a normal store or Release build. See [first-round verification](verification/2026-10-26-original-sentence-review.md) for executed checks and remaining device acceptance.

## Inline macOS settings

`testMacSettingsStaysInVocabularyWindow` uses the existing disposable interrupted-import fixture and its synthetic `original` word. It checks the sidebar entry, Account/General/Privacy/Updates content, unchanged window count and no settings sheet, return to the selected word, Command-comma routing, and the absence of vocabulary search while Settings is open. Run this targeted Mac UI case for navigation changes; build both app targets because the root/settings views are shared.

The [2026-10-27 verification record](verification/2026-10-27-inline-settings.md) records passing Mac navigation UI assertions and both builds, the captured window, and the subsequent warning fix and local installation. The follow-up Mac run has no runtime warnings; the iPad add/relaunch/reset/delete regression also passed.
