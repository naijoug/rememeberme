# Everyday Chrome lookup acceptance — 2026-11-05

Tested the existing installed Remember Me extension in the user's everyday
Chrome `naijoug` profile, using a synthetic page served only on loopback.
No extension reload/reinstall, cache purge, account change, or vocabulary
save/import/reset/delete was performed. Existing unrelated working-tree edits
were retained. The current feedback watcher passed its health check using its
own pinned Node executable; no restart was needed.

## Timing method and results

The fixture displayed `performance.now()` elapsed time from the final selection
mouseup. Screenshots were captured continuously through the ordinary browser
tool and inspected around the transition from loading to visible Chinese text.
The closed shadow root was not modified. These are observed rendering intervals,
not API durations or a cold-provider benchmark. Existing caches were retained;
"first" means the first selection of that fixture in this run. No network trace
was available to prove a client cache miss or zero HTTP on repeats.

| Fixture | First Chinese result | Repeated Chinese result |
| --- | --- | --- |
| cormorant | After 2,421 ms, by 2,480 ms | Already visible at 249 ms |
| gossamer | After 2,270 ms, by 2,295 ms | Already visible at 249 ms |

The repeat values are upper bounds because the first captured frame already
contained the result. Both first results displayed Magpie attribution. Packaged
English definitions and IPA were already visible in the initial frames at
217 ms and 238 ms respectively. A preliminary tamarind selection also completed,
but its sparse captures were excluded from the main timing comparison.

## Sentence explanation

Selected `gossamer` in the synthetic sentence:

> A thread of gossamer drifted across the sunlit garden.

The initial button displayed the consent notice, establishing that consent was
off. Enabled explanation for this synthetic test. The result showed the word's
contextual meaning, the full sentence translation
`一缕蛛丝在阳光照耀的花园里飘过。`, an additional usage note, and
`AI explanation · Magpie · Not saved`. It was complete by the frame captured
approximately 4.6 seconds after clicking Enable and explain. Clicking Explain
this sentence again also returned the complete result (observed by 2.2 seconds;
not a precise completion measurement).

Ordinary Chinese translation remained displayed alongside the explanation.
The fixture bookmark counters stayed at zero. The tab's captured warning/error
log was empty; this does not audit the extension service worker's full log.

## Data preservation and remaining manual cleanup

No bookmark or context-menu save was clicked. No vocabulary database or browser
profile file was read/written by the test harness, and no user vocabulary was
substituted for fixtures. The pre-test native popup showed 18 words, but no
before/after database hash comparison was performed. Lookup cache entries may
have been added through normal queries.

**Sentence-explanation consent remains enabled.** Attempting to open the existing
extension's popup/settings URL to restore the initial off state was rejected by
the browser tool's URL security policy (`chrome-extension:` is blocked). No
alternate surface or workaround was attempted after that rejection. The user
must turn sentence explanation off in Remember Me Settings to restore the
original preference. This remaining setting change was explicitly disclosed.

## Evidence

- First cormorant result: `../../.qa/verification/2026-11-05-everyday-query/cormorant-first.jpg` (local-only)
- Last cormorant loading frame: `../../.qa/verification/2026-11-05-everyday-query/cormorant-before-result.jpg` (local-only)
- Repeated cormorant result: `../../.qa/verification/2026-11-05-everyday-query/cormorant-repeat.jpg` (local-only)
- First gossamer result: `../../.qa/verification/2026-11-05-everyday-query/gossamer-first.jpg` (local-only)
- Last gossamer loading frame: `../../.qa/verification/2026-11-05-everyday-query/gossamer-before-result.jpg` (local-only)
- Repeated gossamer result: `../../.qa/verification/2026-11-05-everyday-query/gossamer-repeat.jpg` (local-only)
- Sentence explanation: `../../.qa/verification/2026-11-05-everyday-query/sentence-explanation.jpg` (local-only)
- Repeated explanation: `../../.qa/verification/2026-11-05-everyday-query/sentence-repeat.jpg` (local-only)

No new documentation/code discrepancy was verified in this acceptance run.
No source changes or automated-test claims are part of this report.
