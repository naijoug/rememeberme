# Remember Me project architecture

Reviewed against the current working-tree source on 2026-10-14. This is an inventory of the implemented architecture, not a browser verification record. The [Cloudflare implementation plan](cloudflare-implementation-plan.md) is historical design context; the current deployment target is Tencent Lighthouse.

## Current application boundary

Remember Me has a WXT browser extension using Vue 3/TypeScript and native macOS/iOS clients using SwiftUI. The extension selects words from webpages, looks up definitions/translations and stores encounters locally. Native targets provide local vocabulary, lookup/editing, backup/restore, review and sharing-draft code; platform/device acceptance and the full release remain in progress. The Node/SQLite package implements shared authentication, conditional sync and configured private translation (Magpie or legacy Hermes) and is deployed on Tencent Lighthouse. A real authenticated synthetic HTTP request through the backend and isolated Hermes has passed. The installed Chrome extension and Mac app have completed a hosted sync round trip. Signing in selects the account vocabulary and starts sync, with a separate preview for copying device words. Physical iPhone acceptance remains open. Current host evidence is in [Tencent deployment](../backend/docs/tencent-deployment.md).

```text
rememberme/
├── AGENTS.md                       # Repository working instructions
├── README.md                       # Setup and documentation entry point
├── docs/
│   ├── architecture.md             # Implemented project architecture
│   └── cloudflare-implementation-plan.md  # Proposed website/backend/sync
├── frontend/
│   ├── README.md                   # Frontend boundaries
│   ├── browser-extension/          # WXT runtime
│   │   ├── entrypoints/            # Background, page content and toolbar popup
│   │   ├── components/             # Shared Vue UI
│   │   ├── services/               # Messaging, storage, lookup and theme logic
│   │   ├── types/                  # Data and message contracts
│   │   ├── assets/                 # Shared UI styles and page-host positioning
│   │   ├── public/                 # Packaged icons; dictionaries are backend resources
│   │   ├── config/                 # Local feedback constants
│   │   ├── scripts/                # Dictionary generation and development tools
│   │   ├── preview/                # Component preview with sample data
│   │   ├── tests/                  # Content-entrypoint tests
│   │   ├── docs/                   # Extension behavior, architecture and checks
│   │   ├── package.json / package-lock.json / .nvmrc
│   │   └── wxt.config.ts / wxt.feedback.config.ts / vitest.config.ts
│   ├── apple/                      # Native targets, Swift packages, tests and docs
│   └── designs/                    # Static design references, not applications
├── contracts/                      # Shared schema and synthetic fixtures
└── backend/
    ├── src/                       # Auth, conditional SQLite store, bounded HTTP/API
    ├── migrations/                # Versioned SQL schema
    ├── tests/                     # Node/SQLite and mocked provider fixtures
    ├── public/                    # Small connection page
    └── README.md                  # Independent package/lockfile and evidence
```

Extension tests also live alongside services/components and the popup entrypoint. Dependencies and generated files are omitted from the tree. The repository root has no Node package or workspace manifest; use the extension's `.nvmrc`, lockfile and `npm ci` from its package directory. Apple clients use Xcode/SwiftPM independently. Root `node_modules/` and the empty root `utils/` have been removed.

## Runtime and data flow

```mermaid
flowchart TD
    Page[Webpage selection card] -->|Lookup messages| Background[Extension background]
    Page -->|Vocabulary messages| Background
    Popup[Toolbar vocabulary popup] -->|Vocabulary messages| Background
    Menu[Browser context menu] --> Background
    Background --> Queue[Vocabulary operation queue]
    Queue --> Words[Partitioned IndexedDB: words and outbox]
    Words -->|Explicit account copy and enable| API[Node API on Tencent Lighthouse]
    Mac[macOS client and durable local store] -->|Authenticated sync| API
    API --> SQLite[SQLite WAL database]
    Background --> Cache[Bounded persistent query cache]
    Cache -->|Miss or refresh| API
    API --> Reviewed[Approved bilingual dictionary]
    Reviewed -->|English miss| WordNet[Server WordNet]
    API --> IPA[Server IPA and category catalog]
    API -->|Missing fields only| Online[Existing provider fallbacks]

```

The background is part of the installed extension. It owns the vocabulary queue and provider requests; it is not a remote server. The content script extracts the selected sentence and URL and mounts its Vue card inside a closed ShadowRoot. The toolbar popup uses the same UI components/styles for the vocabulary list and reading view. Both use runtime messages for vocabulary operations. The browser context-menu handler runs in the background and uses the same storage service.

Browser 0.1.8 combines English, Chinese and exact IPA into a cached entry request. Server resources are sealed under `backend/resources/dictionaries`; the extension does not package them. Missing fields retain the old public provider fallbacks. Ordinary requests contain only a selected word and Chinese target, never page context or a vocabulary list. A compact public catalog is downloaded to classify saved words locally. Saved snapshots and cache-only practice remain usable offline. New entry/catalog routes must be deployed before the lightweight client; source implementation is not hosted acceptance. Native lookup providers and authenticated account synchronization remain separate. See the [server dictionary plan](server-dictionary-implementation-plan.md).


## State ownership and compatibility

| State | Owner and lifetime | Backup behavior |
| --- | --- | --- |
| IndexedDB partitions | Background cloud repository; anonymous/account entries, outbox/checkpoints and recovery archives | Selected live entries export as the compatible plain array |
| `local:words` | Retained original upgrade snapshot | Migration retains it; not overwritten by later account/local writes |
| Extension-origin session IndexedDB | Background device credentials migrated from `local:backendConnection` | Excluded from exports |
| IndexedDB query caches | `rememberme-lookup-cache-v1`: 5,000 words / 20 MiB payloads; the old translation database is read-only compatibility storage | Excluded from vocabulary exports |
| `local:translationCache` | Retained one-time migration source for the IndexedDB translation cache | Excluded from vocabulary exports |
| `local:appearance` | Theme service; read/watched by page and popup, written by the popup | Excluded from vocabulary exports |
| Parsed dictionary shards | Node server memory; versioned files live in backend resources | Excluded from vocabulary exports |
| Selection, lookup state, list navigation and preview fixtures | UI memory; preview fixtures do not access vocabulary storage | Not exported |

Every extension vocabulary mutation uses one background promise queue and a strict IndexedDB transaction for entries plus outbox. The aggregate partition still needs large-store memory/quota validation. A local lost reply cannot be blindly retried; the sync layer instead freezes a unique request/body/epoch before I/O and retries exactly those bytes after restart.

Right-click saves capture the selected partition and its generation before page/provider I/O. The eventual write checks both in the vocabulary queue; switching away and back, disconnecting or publishing cloud recovery invalidates the old save. New account history operations are split by both the 25-event limit and the 256 KiB UTF-8 JSON body limit. A single oversize event/entry rejects account copy/import before publishing any vocabulary or outbox changes; anonymous data and compatible exports remain available.

Counts and histories remain independent: reset retains encounters. Intentional imports are additive; newly inserted histories retain order while existing-word merges use timestamp order. Sync versions/identity/checkpoints stay outside legacy JSON, while local study preferences (pinned/edited sentences, selected senses and confirmed lemma links) export in an optional validated `study` object on each JSON backup entry and remain excluded from cloud sync operations. Browser sign-in automatically selects and synchronizes account vocabulary; pausing retains its downloaded words. Copying pre-sign-in device words requires a reviewed confirmation, after which they follow the current sync preference. Context and URL uploads are opt-in and off by default in the extension (`syncContext` / `syncURLs`, with `syncURLs` gated by `syncContext`, HTTP(S)-only without embedded credentials, `enrichSource` backfill/enrichment and `/api/v1/sources/clear` removal). Rejected stale review grades refresh the queue. Unresolved conflicts and epoch changes pause sending. Confirmed recovery archives the old partition/queue atomically and downloads cloud state, leaving sync paused. Native clients offer finer recovery choices.

Imports, webpage context and provider text are untrusted. Render them as text, and allow navigation only for HTTP(S) history URLs. Exported contexts and full URLs may contain sensitive browsing data. See the [extension architecture](../frontend/browser-extension/docs/architecture.md) for message contracts, definition snapshots, queue limits and permissions.

## Development, build and reference boundaries

| Area | Role |
| --- | --- |
| Extension `.wxt/`, `.output/`, `node_modules/` | Generated types, build/package output and installed dependencies; regenerate using package commands |
| Root `.wxt/` and `.output/`, if present | Legacy artifacts outside the current package boundary; do not use them to load or build the extension |
| Extension `.local-feedback/` | Ignored local development logs |
| Local feedback watcher / macOS LaunchAgent | Optional loopback development service at `127.0.0.1:3937`; updates the separate feedback extension identity |
| Extension `preview/` and `test-selection.html` | Development preview and manual test page; not product entrypoints |
| `frontend/designs/` | Static HTML/style/image/design references; preview may use reference images, but these directories have no application runtime |
| Backend `resources/dictionaries/wordnet/` | Checked-in server data with licenses and metadata; rebuilt explicitly by `scripts/build-wordnet.py`, not fetched by ordinary installation |

Chrome/Edge production output is in `frontend/browser-extension/.output/chrome-mv3/`; Firefox output is `.output/firefox-mv2/` in the same package. Local feedback uses `.output/chrome-mv3-feedback/` and its development server. Build support and a healthy watcher do not prove that a browser loaded an update. See the [package README](../frontend/browser-extension/README.md), [local feedback guide](../frontend/browser-extension/docs/local-feedback.md) and [verification guide](../frontend/browser-extension/docs/testing.md).

## Planned architecture

The older Cloudflare plan is historical context. The current backend target is Tencent Lighthouse with Node/SQLite and private Magpie/Hermes translation; both clients have explicit account sync. The full `frontend/website/` and root npm workspaces remain deferred. The [Apple implementation plan](apple-clients-implementation-plan.md) remains in progress: signed sharing, notifications, complete device/platform acceptance and hosted integration are outstanding. See [native architecture](../frontend/apple/docs/architecture.md), [native verification](../frontend/apple/docs/testing.md) and [deployment](../backend/docs/tencent-deployment.md). Client stores remain independent, with explicit account synchronization through the shared API.

## Documentation map

| Question | Document |
| --- | --- |
| How do I install, develop, load or package the extension? | [Extension README](../frontend/browser-extension/README.md) |
| Which component owns a message, write or external request? | [Extension architecture](../frontend/browser-extension/docs/architecture.md) |
| What does the UI currently do, and which requirements remain unresolved? | [Behavior](../frontend/browser-extension/docs/behavior.md) |
| Where do definitions/translations come from? | [Dictionary sources and limits](../frontend/browser-extension/docs/dictionary.md) |
| What checks are needed and what has actually been run? | [Testing](../frontend/browser-extension/docs/testing.md) and its linked verification records |
| What is proposed for the website and backend? | [Cloudflare implementation plan](cloudflare-implementation-plan.md) |
| How will macOS and iOS clients be built and integrated? | [Apple clients implementation plan](apple-clients-implementation-plan.md) |
| How will local typing practice be added to the extension? | [Typing practice implementation plan](typing-practice-implementation-plan.md) (0.1.7 continuous typing implemented; verification and later phases tracked here) |

Archived specifications are historical context. Design references and dated verification records do not establish that today's working tree passes browser checks.

## Tencent deployment status

The default backend is a single Node process behind an existing HTTPS reverse
proxy with SQLite WAL on persistent disk, bounded in-memory request limiting and
a configured private translation provider, with Magpie and legacy Hermes support. SQL migrations/conditional guards
and legacy number semantics are retained from the Worker implementation.
[Deployment instructions](../backend/docs/tencent-deployment.md) include a service
unit, config templates, packaging, consistent backup and epoch restore rules.
The latest recorded host checks on 2026-10-14 confirmed the deployed API and
isolated Hermes services, live synthetic translation, server-side trusted HTTPS
and configured GitHub app credentials. The recorded runtime is
`20261014-80bfe7fb0c9d`; subsequent GitHub configuration/check tools were installed
without replacing that runtime. The later automatic-lookup release activation is documented in the current deployment record.

The canonical public service responded to `/api/v1/health` on 2026-12-10 and allowed the public Chrome Store item origin on a sync preflight. The [installed-client verification](../backend/docs/verification/2026-10-26-sync-recheck.md) records the authenticated Mac/browser round trip using the local extension ID. The [Apple verification guide](../frontend/apple/docs/testing.md) covers repeating the wire checks with synthetic data. The deployment record documents manual TLS renewal and a certificate expiry of 2027-01-12 at 09:40:43 Asia/Shanghai.

## Independent dictionary generation

The standalone backend dictionary CLI uses a separate SQLite database for
versioned word selections, build jobs, draft entries, provider attempts and review
audits. It does not use the account/sync database or the disposable translation
cache. The first selection contains 1,000 editorial common-word spellings.
Approved editions produce immutable JSON shards. The server now reads the reviewed 15,434-spelling catalog before WordNet and provides versioned entry/catalog APIs to browser 0.1.8; other clients
retain their existing lookup providers and preserve the additive snapshot metadata. See the
[operating guide](../backend/docs/dictionary-build.md).
