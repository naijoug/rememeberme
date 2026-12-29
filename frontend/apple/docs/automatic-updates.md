# macOS automatic updates

The macOS application uses Sparkle **2.10.1**, pinned in `project.yml` and the
Xcode workspace's `Package.resolved`. Sparkle is linked only by the Mac app;
the shared Core/UI Swift packages and iOS app do not depend on it.

The RememberMe menu and Settings → Updates offer **Check for Updates…**.
Automatic checks default on (Sparkle's daily interval); automatic downloading
and installation default off and can be enabled in Settings. Sparkle presents
download progress, errors, installation and relaunch actions. Automatic installs
normally finish at application quit. Preferences are owned by Sparkle's defaults,
not duplicated in the vocabulary database. Disposable UI-test stores and the
`local-run.py mac` development bundle disable the updater. Development builds
use a separate identifier and sandbox and cannot install the release channel.

## Trust and hosting

- Personal public repository: `naijoug/rememeberme`.
- Stable signed feed: `https://github.com/naijoug/rememeberme/releases/download/macos-stable/appcast.xml`.
- Immutable archives: `macos-vVERSION` GitHub releases.
- Ed25519 Keychain account: `naijoug.rememberme`. Only the public key is in
  `Configuration/Mac-Info.plist`. Never export the private key into source,
  command arguments, build logs, releases or chat.
- Both the feed and the archive require valid signatures. The archive is
  verified before extraction. Invalid-feed failures do not expire into an
  unsigned-feed fallback. Downloads use HTTPS and system profiling is disabled.
- Update requests go to GitHub/CDN endpoints and include normal connection and
  app-version metadata. Vocabulary, account credentials and source sentences
  are not sent by the updater.

## Local signing and storage

The 0.2.0 release used ad-hoc signing. Starting with the 0.2.1 candidate,
the packaging script uses Developer ID Application signing, secure timestamps
and the Hardened Runtime for the app and its nested Sparkle components.
It preserves the bundle identifier, the unsandboxed user Application Support
directory and the existing update key. macOS may ask for Keychain access after
this signing change. Sign in again if needed. The Xcode development target
keeps its sandbox entitlements. The distribution disables the sandbox installer
service and leaves the app unsandboxed.

As in Loom, `~/.config/naijoug/apple-release.env` links to a private iCloud
configuration file. Only use a trusted shell file. `APPLE_RELEASE_CONFIG` can
override its path. Set `DEVELOPER_ID_APPLICATION` and `DEVELOPMENT_TEAM` there,
plus `NOTARY_PROFILE` for notarization. The script requires a single matching
valid identity in Keychain. Missing or mismatched configuration stops the build.
Private signing material stays outside this repository. Keep RememberMe's
Sparkle Keychain account and repository independent of other apps.

## Build, sign, publish

Use Xcode with the pinned SwiftPM dependency. For each new release, increment
the Mac target's `MARKETING_VERSION` and numeric `CURRENT_PROJECT_VERSION` in
`frontend/apple/project.yml`, run `xcodegen generate` in that directory and add
`frontend/apple/docs/releases/VERSION.md`. Build numbers must strictly increase
even for rollback releases.

From the repository root, build a local signed candidate:

```sh
python3 frontend/apple/scripts/package-macos-update.py
```

This builds both Intel and Apple silicon, checks the embedded feed and existing
Sparkle public key, signs from the inside out, and verifies the extracted ZIP,
signed archive and signed feed. Output is under
`frontend/apple/.output/macos-VERSION-local/`, including `stage/Remember Me.app`,
the ZIP, `appcast.xml`, and SHA-256 digests in `release.json`. To rerun, pass
`--output` with a new directory. The default command does not install, notarize
or publish. Signing uses Apple's timestamp service.
Release builds remap the home directory and omit local debugging symbols.
Before submission and publication, the packaging tools check ZIP contents
for local paths, unexpected email addresses, common private key and token
patterns and database files. Release metadata is checked separately. The
upstream license contact is preserved. Developer ID signatures still identify
the signing organization and team. Reusing the certificate preserves this
public information. Review release notes and artifacts before publishing.

An existing unsigned universal build and pinned tools can also be supplied
with `--app` and `--sparkle-tools`.

For an authorized production release, build from the selected clean main commit.
The following command uploads the app to Apple. It records the submission ID in
`notary-id.txt`, waits for acceptance, staples the ticket before signing the
update archive and verifies the ticket and Gatekeeper assessment again after
extraction. Retain the submission ID for follow-up if the wait times out.

```sh
python3 frontend/apple/scripts/package-macos-update.py --notarize
```

After reviewing the notarized output, publish separately with personal GitHub
access. The publisher rejects local packages and verifies the notarized ZIP.

```sh
python3 frontend/apple/scripts/publish-macos-update.py frontend/apple/.output/macos-VERSION-notarized
```

The first feed publication additionally requires `--initialize-channel`. The
publisher checks the personal GitHub identity/repository, signatures, checksums,
clean committed Apple source and increasing build number. It publishes the
immutable app release and verifies its public download before advancing the feed.
An app-upload/download failure leaves discovery on the previous release. If advancing an existing feed fails, the publisher attempts to restore the previous signed feed. An
existing version's archive is never overwritten. The mutable `macos-stable`
release is marked prerelease only to keep this infrastructure entry out of
GitHub's latest-app release selection; its appcast items are the stable channel.

Do not hand-edit an already signed appcast. Re-sign every metadata change.
Losing the only signing key prevents this channel from issuing trusted
updates; retain the login Keychain through the user's normal secure backup process.

## Verification

`scripts/verify-macos-updater.py` uses the official `sparkle-cli` built from the
pinned Sparkle source. It generates unique, disposable app identities and tests
real discovery, download, installation, no-update behavior, unavailable feeds,
tampered feed rejection and tampered archive rejection. A separate SQLite fixture
must remain byte-identical. It never targets or launches the user's app.

After a local package build, run from `frontend/apple`:

```sh
xcodebuild -quiet -project .qa/mac-release/SourcePackages/checkouts/Sparkle/Sparkle.xcodeproj \
  -scheme sparkle-cli -configuration Release -derivedDataPath "$PWD/.qa/sparkle-cli" \
  -destination "platform=macOS,arch=$(uname -m)" CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual ONLY_ACTIVE_ARCH=YES build
python3 scripts/verify-macos-updater.py --developer-id \
  --sparkle-cli .qa/sparkle-cli/Build/Products/Release/sparkle.app \
  --sparkle-tools .qa/mac-release/SourcePackages/artifacts/sparkle/Sparkle/bin
```

This tests an ad-hoc installation upgrading to a Developer ID fixture. Omit
`--developer-id` to exercise ad-hoc upgrades. See the [0.2.0 verification](verification/2026-10-26-auto-updates.md)
and [0.2.1 local checks](verification/2026-12-29-mac-signing.md).

Existing pre-0.2.0 apps have no updater and need one bootstrap replacement.
Subsequent releases use Sparkle to replace the app bundle; vocabulary, Keychain
credentials and other Application Support files are outside that bundle.

References: [Sparkle integration](https://sparkle-project.org/documentation/),
[SwiftUI setup](https://sparkle-project.org/documentation/programmatic-setup/),
[sandbox requirements](https://sparkle-project.org/documentation/sandboxing/),
[signed publication](https://sparkle-project.org/documentation/publishing/).
