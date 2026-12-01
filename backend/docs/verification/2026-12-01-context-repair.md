# Sentence explanation timeout and Tencent cutover

The production RememberMe API now uses `MAGPIE_CONTEXT_MODEL=zhipu/glm-5.3-flash` through its existing loopback Magpie gateway. The browser extension candidate sends capability discovery and consented sentence requests to `https://rememberme.couplelabs.cn/api/v1/public/lookup/`. Tree and archive checks used synthetic sentences only.

## Diagnosis

The finance sentence “The bank approved the loan.” reproduced HTTP 504 with `EXPLANATION_TIMEOUT` on the Tencent API at port 8787 in 15.003 seconds. An isolated instance of the deployed runtime repeated the request against Magpie with a unique session for route correlation. Only the requested model varied between probes. The explainer retained its production prompt, JSON contract and 15-second budget.

| Model requested | Observed outcome |
| --- | --- |
| Historical explanation group | Magpie’s matching session trace selected `nvidia/z-ai/glm-5.3-flash`. The adapter received no response headers before its deadline and returned 504 in 15.048 s. |
| Explicit DeepSeek Flash | The application returned 503 in 428 ms. The trace selected the requested DeepSeek model. |
| Explicit Zhipu GLM Flash | The trace and headers identified `zhipu/glm-5.3-flash`. The application returned 200 and the correct financial sense in 1.197 s. |

This identifies the slow selected route and the timer that returned 504. The trace does not explain the delay inside that upstream service. Selecting Zhipu for explanations avoids the slow routing decision. The application continues to enforce its existing timeout.

## Activation and acceptance

Before activation the deployed runtime used a disposable SQLite database and the proposed environment to test eight explanations. Finance/river bank, charge as a fee/accusation, issue as a verb/noun, instruction-like text and a long context all returned 200 with the expected meanings. Elapsed time ranged from 1,144 to 1,606 ms, with a median of 1,281 ms.

The environment edit was limited to the sentence model. Only `rememberme-api` restarted. Its running environment confirmed the new selector and the existing word selector, `group/translator`. The production API returned the correct financial sense before the client cutover. Caddy, the bridge, the old connector and Magpie remained active.

| Public HTTPS check from the same Mac | Tencent direct | Existing Worker |
| --- | ---: | ---: |
| Finance bank | 1,364 ms on repeat | 2,470 ms |
| River bank | 1,208 ms | 2,285 ms |
| Charge a fee | 1,320 ms | 2,692 ms |

The first direct finance attempt produced no HTTP response (curl status 000, 28 ms). Its separate repeat returned a valid 200. All six reported responses passed schema and meaning checks. These are individual samples and do not establish a service percentile.

The real Chrome 153 acceptance opened the packaged 0.1.7 extension in a disposable profile. Capability and both explanation POSTs used the Tencent origin. Cancelling consent sent no sentence, the loan and river fixtures produced distinct meanings, and revoking consent cleared the card. Vocabulary and exported records stayed empty. A separate simulated-provider browser run checked cancellation and shared requests. The six targeted extension unit suites passed 68 tests, and type checking, the Chrome build and ZIP integrity checks passed. ZIP SHA-256: `9966c09233795bb032a81327644a1e6d98856b3046326acace248424b7f4064f`. This package was not submitted to the store.

Local-only probe results are in `backend/.qa/context-repair/`. Browser acceptance and screenshots are in `frontend/browser-extension/.qa/context-repair/live/`.

## Configuration and documentation differences

- The November [word-routing policy snapshot](../../deploy/word-translation-routing.json) lists DeepSeek and Zhipu for word translation. The live `translator` group now has six entries and starts with an automatic MiniMax group. The running application still selects `group/translator` as implemented in [the runtime](../../src/node-runtime.ts). This repair leaves the word group as found and labels the saved definitions as historical.
- The [November deployment record](../tencent-deployment.md) and routing snapshot identified `group/rememberme-context-20261105` as the sentence setting. That was the live setting at diagnosis. The new deployment entry, [environment example](../../deploy/api.env.example) and policy selector record the verified explicit Zhipu route. The old group is retained.
- The [previous ingress checkpoint](2026-12-01-direct-word-lookup.md) recorded the temporary split between direct word lookup and Worker-based sentence explanation. The [client configuration](../../../frontend/browser-extension/config/backend.ts), browser acceptance scripts, current extension documentation and privacy source now reflect direct routing for both. The existing published privacy page still describes the store version.

## Rollback

The original and verified candidate environments are stored privately on the host under `/etc/rememberme/context-repair-20261201.PnMAzx/`. To revert the model setting, check for intervening edits, restore only the previous `MAGPIE_CONTEXT_MODEL` value and restart `rememberme-api`. This would restore the group that timed out during these probes. The client can independently return to the earlier Worker ingress, which reaches the same backend.
