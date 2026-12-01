# Direct word lookup on rememberme.couplelabs.cn

The Tencent Caddy site now routes `/api/v1/public/lookup/*` through the [lookup rules](../../deploy/rememberme-lookup.routes) to the loopback bridge on port 8788. The bridge forwards approved paths to the API on 8787. Other site paths keep their existing handler. The extension candidate uses the direct site for dictionary and single-word translation. At this checkpoint explanation and its capability check remained on the Worker. The [subsequent repair and cutover](2026-12-01-context-repair.md) supersedes that temporary split. The anonymous translation cache retains its existing keys.

## Public comparison

One Mac used its normal resolver and verified HTTPS for both hosts. Eight synthetic words were tested sequentially with a new curl connection per request, alternating which host received each word first. Both routes used the same extension Origin and payload. Each host received four explanation requests covering the finance and river senses of “bank”. Timings include connection setup. Provider caches are shared, and English dictionary sources can differ between routes.

| Request | Worker valid / total | Direct valid / total | Worker P50 / P95 (ms) | Direct P50 / P95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Capability | 8/8 | 8/8 | 969 / 1,228 | 68 / 100 |
| English definition | 7/8 | 7/8 | 794 / 828 | 103 / 964 |
| Chinese translation | 8/8 | 8/8 | 1,665 / 5,322 | 745 / 2,243 |
| Repeated translation after warming the same word | 8/8 | 8/8 | 903 / 1,110 | 62 / 86 |
| Context explanation | 0/4 | 0/4 | — | — |

P50 is the median of successful responses. At these sample sizes nearest-rank P95 is the largest successful observation. Both hosts returned a dictionary 404 for “doomscrolling”. Direct WordNet hits and the external dictionary hit for “selfie” returned usable definitions. All eight explanation responses returned HTTP 504 with `EXPLANATION_TIMEOUT`. The earlier diagnostic with the original Caddy site and a pinned IP also returned four timeouts per host. This comparison does not establish a long-term percentile or model-only latency.

## Activation and verification

The host’s existing site file `/etc/caddy/acli.d/sites/rememberme.caddy` gained one import of `/etc/caddy/rememberme-lookup.routes`. Caddy validated the combined production configuration and reloaded with SIGUSR1 while retaining its PID. The existing certificate and DNS record served the new route. The account identity endpoint still required authentication (401), health returned 200, an unknown lookup path returned 404, and a legitimate Chrome extension preflight returned 204 with the expected allow-origin, method and headers.

Ten isolated checks exercised the Caddy rules and real bridge with a synthetic upstream, including client address replacement, credential stripping, origin rejection, preflight methods and headers, body limits and account-path isolation. A disposable Chrome for Testing 153 profile loaded the local build and sent “hangry” through its real definition and translation message handlers. Both responses came from the canonical Tencent HTTPS origin and passed the extension’s validators. The profile saved zero vocabulary records. Separately, desktop Chrome consent and cancellation checks used simulated provider responses.

The direct comparison and repeated-word samples are available locally in `backend/.qa/direct-lookup/public.json` and `backend/.qa/direct-lookup/warm.json`. Extension source and a local Chrome build were updated. No store package was submitted.

## Rollback

Older clients still use the personal Worker. A client rollback can point word lookup back there without a cache migration. For server rollback, remove only the new import from the current RememberMe site after checking for subsequent edits. The pre-change site is saved at `/var/backups/rememberme-lookup-ingress.osPesg/original.caddy`. Validate the combined Caddyfile, gracefully reload Caddy, then verify the existing account and lookup responses. The underlying API and database require no rollback for this ingress change.

## Documentation and implementation

| Location | Corresponding implementation | Resolution |
| --- | --- | --- |
| [Extension README, Backend connection](../../../frontend/browser-extension/README.md#backend-connection) | [Client origins](../../../frontend/browser-extension/config/backend.ts) | Updated the Worker-only word lookup description to the direct site and identified the remaining Worker traffic. |
| [Extension architecture](../../../frontend/browser-extension/docs/architecture.md) | [Server dictionary](../../src/lookup.ts), [translation cache](../../../frontend/browser-extension/services/translation-cache.ts) | Updated English provider order on the direct path and documented the deliberately retained cache key namespace. |
| [Privacy source](../../../frontend/browser-extension/docs/release/privacy-policy.md) and the dated [published policy asset](../../lookup-gateway/public/privacy.html) | [Client origins](../../../frontend/browser-extension/config/backend.ts) | Added the direct word route to the candidate disclosure. The existing public policy describes the released Worker-based client. Its publication has not been updated. |
| [Caddy site example](../../deploy/caddy.conf.example) | Active RememberMe Caddy site and [lookup routes](../../deploy/rememberme-lookup.routes) | Removed the outdated unresolved-host setup note and added the import for public lookup. The live site retains its existing certificate directives. |
| [Browser acceptance script](../../../frontend/browser-extension/scripts/verify-context-explanation.cjs) | [Explanation build flag](../../../frontend/browser-extension/config/backend.ts) | Removed the obsolete claim that the production build defaults to disabled. The browser fixture now checks the expected host for each request. |
