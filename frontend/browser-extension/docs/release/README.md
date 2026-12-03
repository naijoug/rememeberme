# Chrome release preparation

Build the upload ZIP after the release PR merges, from the exact main commit recorded for the release. See the [repository release workflow](../../../../AGENTS.md#release-from-main).

## 0.1.12 — headphones shortcut for dictation

The vocabulary list now opens dictation from the headphones icon beside Settings. The button shows **单词听写** on hover and uses the same accessible name for screen readers. The Chrome update is `.output/remember-me-0.1.12-chrome.zip`.

## 0.1.11 — vocabulary initialization recovery

Use `.output/remember-me-0.1.11-chrome.zip` for this update. After a temporary storage failure, reopening the vocabulary retries initialization in the same background worker. If an older extension page blocks a database upgrade, close that page and retry.

## 0.1.10 — editable field privacy and provider cooldown

Upload `.output/remember-me-0.1.10-chrome.zip` to the existing Remember Me item. The permission set is unchanged. Existing device credentials migrate before legacy storage is cleared.

## 0.1.9 — server dictionary and Tencent direct lookup

The Chrome extension requests uncached entries and the category catalog from the Tencent API. Consented sentence explanations use the same direct origin. Existing saved vocabulary and local practice remain available. The release archive is `.output/remember-me-0.1.9-chrome.zip`.

## Server dictionary candidate 0.1.8

Deploy the compatible entry/catalog API and bridge/gateway routes before distributing this lightweight ZIP. `npm run zip` rejects full dictionary directories and enforces 3 MiB extracted / 1.5 MiB ZIP budgets. Use `scripts/verify-server-dictionary.cjs` for reproducible local transport-chain acceptance; use public smoke only after deployment. The earlier local-dictionary receipts describe their original releases.


## Continuous typing candidate (0.1.7)

Copy now uses direct word-level input, typo reset and automatic progression. Local
Chinese cache presentation and cached IPA/device speech add no provider calls or
permissions. The final [interaction acceptance](../verification/2026-11-05-typing-flow-review.md)
uses an extracted ZIP and synthetic vocabulary. No Web Store submission is implied.

## Typing practice candidate (0.1.6)

The package adds a local `practice.html` entry with Copy and Spelling modes. The
integrity checker requires its transitive JS/CSS alongside existing entrypoints.
Permissions remain storage/contextMenus/identity/alarms. Old 0.1.3 fixtures use the
two-permission historical manifest; 0.1.4/0.1.5 retain four permissions.

Use `scripts/verify-typing-practice.cjs` with synthetic words and an isolated Chrome
profile for the new flows. Do not reinstall the user's extension to test upgrades.
See [verification](../verification/2026-11-05-typing-practice.md). Packaging and local
acceptance do not constitute Web Store submission or public-policy publication.

## Sentence explanation release (0.1.5, 2026-10-27)

Current artifact: `.output/remember-me-0.1.5-chrome.zip`. Personal lookup and privacy policy use `https://rememberme-lookup.couplelabs.workers.dev`. Explain this sentence is available after compatible capability discovery, with first-use consent and a click per request. Explanation results are temporary and separate from saved history. PR 7 verified the exact ZIP, live model samples, public off/on routing and the installed local-feedback entry. Earlier version sections below are historical checkpoints.


## Settings and automatic sync (0.1.4, 2026-10-26)

The 0.1.4 candidate was `.output/remember-me-0.1.4-chrome.zip`. Sign-in enables
account sync automatically; reviewed copying remains required for pre-sign-in
device words. The top bar now reads `Setting`, with a back button. Older release
instructions and acceptance below retain their original version scope.
See [current verification](../verification/2026-10-26-auto-sync-settings.md).

## Account-enabled source (2026-10-25)

Current source enables optional GitHub account controls after local session and
migration verification. New packages request `identity` and `alarms` in addition
to `storage` and `contextMenus`. The integrity validator and smoke script now
expect this manifest and account controls in the unified Settings page. Old 0.1.1 acceptance records
remain historical and do not validate this candidate's new permissions or OAuth.
Deploy backend migration 0007 and verify the public callback/CORS before release.
The retained store listing below is for 0.1.1; update submission disclosures for
account identity/authentication and opt-in vocabulary sync before uploading a new
candidate. See [current checks](../verification/2026-10-25-account-sessions.md).

## Historical first-lookup update (0.1.3, 2026-10-25)

Release 0.1.3 included bounded automatic translation recovery after an
initial network failure. The first attempt has five seconds and both attempts
share nineteen seconds; vocabulary mutations are never retried. Magpie's low
reasoning and eight-second budget reserve room for MyMemory fallback.

## Magpie client update (2026-10-24)

The current build is 0.1.2 and accepts Magpie, Hermes and MyMemory translation
snapshots. The backend now uses Magpie; installed 0.1.1 clients need updating.
The new ZIP passed disposable Chrome selection, source rendering, storage,
export/import and restart checks. Historical records below apply to their
original artifacts, not this ZIP. See [deployment and acceptance](../../../../backend/docs/verification/2026-10-24-magpie.md).

Set `REMEMBERME_ACCEPTANCE_DIR` when running `scripts/release-smoke.cjs` to save
new evidence separately from historical release screenshots.


Target: Chrome Web Store **0.1.1**. Publisher **naijoug**; support [GitHub Issues](https://github.com/naijoug/rememeberme/issues). This release includes local vocabulary and automatic server lookup; account login/synchronization is disabled until its hosted flow is accepted. Addresses are internal configuration. No store submission or approval is implied.

## Materials

- [Listing, privacy dashboard copy and reviewer instructions](store-listing.md)
- [Privacy policy source](privacy-policy.md) and [public policy](https://rememberme-lookup.couplelabs.workers.dev/privacy)
- [Promotional tile](assets/promo-small.png), [icon](../../public/icon/128.png)
- Actual installed-extension captures and `assets/release-acceptance.json`, regenerated by formal ZIP acceptance
- [0.1.1 file-integrity/upgrade verification](../verification/2026-10-15-011-package-upgrade.md)
- [2026-10-15 candidate verification](../verification/2026-10-15-release-candidate.md)
- [Testing guide](../testing.md), with actual run records under `../verification/`

## Reproduce the Chrome candidate

Use Node **22.22.3** from `.nvmrc`, in `frontend/browser-extension/`:

```sh
nvm use
npm ci
npm audit
npm test
npm run compile
npm run zip
```

The `zip` command builds only in `.output/release-staging/chrome-mv3`, then extracts and verifies the archive before reporting success. It leaves the prior `.output/chrome-mv3` and active `.output/chrome-mv3-feedback` untouched.

Chrome output: `.output/remember-me-0.1.1-chrome.zip`. Upload only that production ZIP. Never upload repository configuration, secrets, a feedback build or a developer profile. The WXT upgrade preserves TypeScript strict mode with the prior unchecked-index behavior explicitly configured; it does not claim newly enabled unchecked-index enforcement. The current production manifest requests `storage`, `contextMenus`, `identity` and `alarms`. WXT's metadata importer receives Vue/CSS stubs only in its inline metadata environment; normal builds use real UI modules.

## Formal ZIP browser acceptance

`scripts/release-smoke.cjs` extracts the generated Chrome ZIP and loads those exact files in a fresh, disposable Chrome for Testing profile. It never attaches to the user's browser or real vocabulary. Its test-owned DevTools connection reads the actual closed shadow DOM without modifying production encapsulation.

The script exercises live word-only server lookup, English definitions, hidden API addresses and optional account controls, intentional records, count reset/history retention, deletion confirmation, export/import, invalid JSON rejection and real process-restart persistence. It records actual screenshots and results; a failure does not become release evidence. The historical 0.1.0 native toolbar/right-click run is recorded in `assets/native-acceptance.json`. The 0.1.1 upgrade test additionally opens the real browser action popup offline using Chrome’s action API; its result records that separately from a manual menu click. The driver uses only its disposable profile and asserts exactly one word/count/history after completion.

With an already installed Playwright/Chromium runtime:

```sh
REMEMBERME_PLAYWRIGHT_PATH=/absolute/path/to/playwright node scripts/release-smoke.cjs
```

Run after `npm run zip`. Playwright is intentionally not a production dependency. Live provider/network results are separate from the mock unit suite.

## Submission boundary

Review the dated acceptance record and any unrun checks, then upload the candidate ZIP, listing, images and public policy through the publisher account. Account registration, data-use certifications, distribution choice and final submission are publisher actions; review/approval is external. Do not advertise a private beta connection as a guaranteed SLA or claim OAuth/account sync is available.

## Firefox

Firefox packaging remains a separate release target. A successful build is not AMO acceptance. Its add-on identity, transmission/consent declarations, source archive and installed browser behavior need a dedicated verification. The current candidate is Chrome-only.

## Existing vocabulary

Legacy JSON count/history compatibility is retained. Reset preserves history. Import adds counts and history; import each backup once. Different extension identities have separate storage: export from the old installation and import once into the new one, verifying fixtures before retiring an old copy. Backups contain full URLs and sentences. Never replace profile files or use real vocabulary as test data.

## 0.1.1 popup recovery release

- A stalled read from the extension background stops loading after ten seconds and shows a retryable error. No writes time out or retry automatically.
- Release packaging uses a separate staging directory and verifies every linked popup/background/content script, transitive code import, stylesheet and image asset in the extracted ZIP. Missing files or development/temporary dependencies fail the command. A SHA-256 inventory accompanies the archive.
- `scripts/release-upgrade.cjs` loads the accepted 0.1.0 ZIP and the new ZIP at one test-owned install path/profile. It verifies unchanged identity/local data, repeated offline popup loads, a controlled stalled read, recovery, process restart and the actual Chrome action popup. Run with `REMEMBERME_PREVIOUS_ZIP=/absolute/path/to/accepted/remember-me-0.1.0-chrome.zip` and the Playwright variable shown above.
- Local feedback recovery helpers remain development tooling. The production ZIP bundles its own popup and has no localhost dependency. `local:start`/toolchain checks fix the development installation independently.
- Updating a manually unpacked installation requires a completed replacement in its original directory while it is not running, then reloading that same entry. Do not point Chrome at the disposable release-staging directory, which a later package build may recreate. Do not uninstall or repeatedly import a backup. Store distribution uses the same signed item; that external delivery is not simulated here.

Data processing is unchanged from the published 0.1.0 privacy policy, which also describes 0.1.1. Service addresses remain internal. A damaged/deleted installation directory cannot be made universally immune to ERR_FILE_NOT_FOUND; this release gates complete packages and prevents its own packaging process from clearing an active directory.
