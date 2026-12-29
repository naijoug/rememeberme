# Local macOS 0.2.1 signing checks, 2026-12-29

Candidate 0.2.1 (3) was built locally using the shared Apple release configuration,
the existing RememberMe Sparkle Keychain account and Sparkle 2.10.1.
The public signed feed still advertised 0.2.0 (2) during verification.

- The universal arm64 and x86_64 application, Sparkle framework and four nested
  helpers passed strict code signature verification. The configured Developer ID,
  team, timestamps and Hardened Runtime were checked in staging and after ZIP
  extraction. The app had neither sandbox nor debugger entitlements.
- The ZIP and appcast passed Sparkle signature verification. The installer feed
  URL and embedded update key were retained. A loopback server served the signed
  candidate feed to the official CLI in probe-only mode. The archived 0.2.0
  application detected the update (exit 0). The staged candidate reported no
  newer update (exit 4). Neither application was installed during the probes.
- Both disposable Sparkle runs passed discovery, unavailable feed, tampered feed,
  tampered ZIP, real download and installation, and current-version handling.
  One upgraded from an ad-hoc fixture to a Developer ID fixture and verified the
  installed team. The other used two ad-hoc fixtures. The separate synthetic
  SQLite file stayed byte-identical in both runs.
- All 14 release policy tests passed under Python 3.9 and 3.14. The publisher
  rejected the local package before GitHub access. The local Debug app was
  rebuilt and launched with its own identifier and disabled updater.

After rebuilding with path remapping, all 831 ZIP entries passed inspection.
No local macOS user directory or build username was detected. The existing
Developer ID certificate still identifies the signing organization and team.

Local artifacts under `.output/macos-0.2.1-local/` have these SHA-256 digests.

| Artifact | SHA-256 |
| --- | --- |
| RememberMe-0.2.1-macOS.zip | `561dc8de0ae8085bbf91d04c05600273ac1a347f07d09b015c6004d3c6c43dec` |
| appcast.xml | `db6a003999d18362d16174f10c7c41f89e9dfc1e7ea03780a2a6ac07f7a93ab9` |

Apple notarization responses were simulated in tests. No real submission,
stapling, Gatekeeper acceptance, GitHub publication, installed-user upgrade,
Keychain migration or user vocabulary check was performed. A notarized build
will have different digests. See [release commands](../automatic-updates.md).
