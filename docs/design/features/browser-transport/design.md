# Design: original-request streaming completion

## Problem and selected boundary

A complete page-side Fetch stream can be reported as cancelled by an affected Chromium version. That breaks an independent artifact observer even when application JSON parsing succeeds. The primary report [Playwright issue 42742](https://github.com/microsoft/playwright/issues/42742) identifies the no-store/streaming combination. The upstream [Chromium correction](https://chromium-review.googlesource.com/c/chromium/src/+/8508456) first appears in Chromium 157. The proposed [Playwright regression 43830](https://github.com/microsoft/playwright/pull/43830) was closed because the maintainers rely on Chromium coverage; it was not merged into Playwright. These sources establish a reason for the toolchain upgrade, not a measured result for this repository.

The selected implementation uses the repository's Node test runner, TypeScript loader and actual Playwright Chromium APIs. A three-case loopback HTTP fixture independently checks page consumption, the original Playwright request, passive native CDP events and the original host response body. No response is mocked, intercepted, cloned or refetched. Cache-Control remains no-store. The shell's production server and product reader are unchanged.

Alternatives were rejected for specific reasons. A JSON-only page consumer would not exercise the streaming path. Replacing no-store would change the server policy. A route interception or second GET would measure different delivery. A version-based skip would accept the broken prerequisite. Browser-side valid JSON alone would miss the transport discrepancy. A mock Response or fabricated event envelope cannot establish Chromium behavior.

## Cases and physical delivery

The complete authored body is the eleven UTF-8 bytes of `{"ok":true}`. Every case first writes `{"ok":` (six bytes). The page records that exact chunk and issues its next native reader.read before invoking an exposed binding. That binding checks the actual owned Page and main Frame, the case identity and the first-chunk/pending-read facts. It then releases the remainder for the complete and truncated cases. The binding is an in-process test synchronization boundary, not an HTTP acknowledgement endpoint. Its promise is joined after body consumption settles, so acknowledgement cannot hold body progress.

| Case | Declared length | Remainder | Expected page terminal | Expected original request |
|---|---|---|---|---|
| Complete | 11 | Five bytes, then normal response end | Eleven bytes, EOF, parsed true | Playwright and CDP successful completion, exact host body |
| Truncated | 12 | Five bytes, then genuine socket FIN | Eleven bytes observed, no EOF or successful parse | Length-mismatch failure and rejected host body |
| Abort | 11 | Withheld; page aborts after six bytes | Six bytes, AbortError, no EOF or successful parse | Cancellation failure and rejected host body |

The valid-JSON truncation control prevents content validity from being confused with complete HTTP delivery. The abort control prevents a browser upgrade from converting a real cancellation into successful completion. Node response finish and premature close are observed too; normal cleanup is never used to induce the expected failure.

For truncation, a second invocation of the same owned binding releases socket FIN only after the page has observed all eleven bytes and issued its next read. This makes the valid-content negative explicit: a stream is allowed to discard queued bytes when a transport error occurs, so sending eleven bytes alone would not guarantee that the page saw eleven. The extra binding does not deliver data or make an HTTP request; it separates the already-observed valid content from the genuinely incomplete declared transport. Both binding acknowledgements are joined after consumption settles.

## Identity and lifetime

One explicit BrowserContext owns sequential isolated pages. Each case has a distinct URL and captured Playwright Request object. The response must belong to that object and its actual frame. Passive Network.requestWillBeSent records the original CDP request ID for that URL; loadingFinished/loadingFailed are accepted only for the captured ID. Duplicate requests or identities are failures. No global current-page label can transfer a late event to another case.

All page, Playwright, CDP, host-body and server terminal observations finish before page teardown. The existing 30-second observation budget bounds missing events as failures. There are no retries or sleeps. Every owned page, CDP session, context, browser and server is closed in cleanup. A primary assertion/transport error remains primary; independent cleanup errors are retained as additional errors rather than replacing it. Listener failures are contained and surfaced to the case.

## Correctness, resources and limits

The quality contract is exact byte equality and explicit native terminal states, not an approximate timing score. Case inputs are eleven bytes; retained metrics are bounded scalar fields and short error descriptions. This is deliberately an authored correctness control. It neither measures maximum reader payloads nor establishes a host-memory, latency, throughput or full-product performance claim. Browser startup is real and remains part of the native test invocation; no startup measurement has yet been made here.

The required backend is an actual Chromium containing the upstream correction. An unavailable or older broken browser fails rather than skips. The development toolchain version and browser version are emitted with each actual result. Static source/type checks do not establish native completion. Full component, gate self-test, packed-template, product proof and deployment acceptance remain separate.
