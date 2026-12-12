# Validation: browser transport

The three native cases below are authored controls, not mining data or a product receipt. On December 12, 2026, the complete native suite passed all three cases without skips using Playwright 1.66.0 and Chromium 160.0.8195.19. Source parsing, type checks and requirement-name checks are separate from this browser result.

| Requirement | Adversarial check | Gate |
|---|---|---|
| SHG-096 | Force an actual pending read before the last data; reject complete page bytes accompanied by failed native termination or an unavailable/different original host body. | `e2e/browser-transport.test.ts::adversarial: a complete no-store stream reaches EOF and retains its original native response body` |
| SHG-097 | Send valid JSON one byte below its declared length, then FIN; require genuine stream/host rejection and the original length-mismatch terminals rather than accepting parseable content. | `e2e/browser-transport.test.ts::adversarial: valid JSON truncated below declared length remains a native transport failure` |
| SHG-098 | Abort with the next native read pending and the remainder withheld; require original cancellation terminals, not EOF or successful parsing. | `e2e/browser-transport.test.ts::adversarial: explicit mid-body abort remains cancellation rather than successful EOF` |

Every case also checks exact case/Page/Frame/request identity, first-chunk delivery, terminal-before-teardown and Node response finish versus premature close. Missing, duplicate or mismatched observations fail within the existing 30-second budget. No retry, policy relaxation or version skip is permitted. Actual runs must retain the selected toolchain/browser version and all per-case metrics.

The actual command was `node --import tsx --test e2e/browser-transport.test.ts`, with the official installed browser selected by `PLAYWRIGHT_BROWSERS_PATH`. The native test runner exited 0 in 1791.3893 ms. The positive case observed complete page EOF, the original host body and both successful request terminals; the negative cases observed the native length-mismatch and cancellation failures. These tiny controls establish transport behavior for this toolchain, not a throughput or memory bound. Full component, gate-selftest, packed-template and published-consumer acceptance remain separate requirements.
