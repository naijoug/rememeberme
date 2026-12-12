# Remember Me

Remember Me currently runs as a browser extension for looking up English words and keeping a local vocabulary encounter history. The repository separates frontend clients, backend services and project documentation.

## Structure

```text
rememberme/
├── docs/       # Current architecture and future implementation plans
├── frontend/   # Frontend clients
│   ├── browser-extension/  # WXT / Vue 3 / TypeScript
│   ├── apple/              # Native macOS/iOS implementation foundation
│   └── designs/            # Static design references
└── backend/    # Node/Hono/SQLite API for Tencent Lighthouse
```

The browser extension lives in `frontend/browser-extension/`. The macOS and iOS apps share SwiftUI and Core Data, and all three clients synchronize account vocabulary through the Node/SQLite service. Sign in with the same GitHub account on each device. New account words synchronize automatically while sync is enabled. Copying words saved before sign-in requires a preview and confirmation. See the [installed Mac/Chrome round trip](backend/docs/verification/2026-10-26-sync-recheck.md).

For local iteration, run `frontend/apple/scripts/local-run.py mac --watch` and `frontend/apple/scripts/local-run.py ios` from the repository root. The [Apple guide](frontend/apple/README.md#local-iteration) includes physical iPhone signing and install instructions.

The extension keeps account-partitioned IndexedDB storage and caches dictionary results. Uncached English and Chinese lookups use the backend public dictionary and fallback routes. Native apps bundle WordNet. See the [project architecture](docs/architecture.md).

## Browser Extension Commands

Run extension commands from `frontend/browser-extension/`:

```bash
cd frontend/browser-extension
nvm install
nvm use
npm ci
npm test
npm run compile
npm run build
npm run dev
```

The repository root intentionally does not contain a Node package manifest or workspace manifest. The browser extension and backend have separate Node package boundaries; root-level Node dependencies and utilities are not required. Use this package's `.nvmrc` and lockfile. Load build output from the package's `.output/`, not any legacy root output. Native packages use their own SwiftPM manifests.

## Frontend

See [frontend/README.md](frontend/README.md) for frontend layout, and [frontend/browser-extension/README.md](frontend/browser-extension/README.md) for browser extension setup, loading instructions, and release commands.

## Working on the Project

[AGENTS.md](AGENTS.md) contains concise project boundaries and task-specific documentation pointers. Read the extension's [behavior](frontend/browser-extension/docs/behavior.md), [architecture](frontend/browser-extension/docs/architecture.md), or [verification guide](frontend/browser-extension/docs/testing.md) when the task needs them. Previous specifications and implementation reports are kept in the [historical archive](frontend/browser-extension/docs/archive/README.md).

The [Cloudflare implementation plan](docs/cloudflare-implementation-plan.md) describes the planned website, backend, vocabulary migration, synchronization and review reminders. See [backend setup and evidence](backend/README.md) for the local API, isolated tests and remaining hosted/native integration. The extension commands and its independent package remain unchanged.

The [macOS and iOS implementation plan](docs/apple-clients-implementation-plan.md) tracks native client implementation. See the [Apple README](frontend/apple/README.md) for Xcode/SwiftPM commands, implemented local foundations and remaining work; builds and domain tests do not establish full first-release acceptance.
