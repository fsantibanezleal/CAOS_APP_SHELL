# Requirements: browser-transport

Status: live

These are native browser-toolchain prerequisites for a gate that observes streamed artifacts. They do not change the gate server's cache policy or admit a product receipt. The fixtures contain only authored loopback JSON.

| ID | Requirement | Gate |
|---|---|---|
| SHG-100 | WHEN an original no-store response delivers all eleven declared bytes through a pending stream read, THE browser transport test SHALL require page EOF and exact JSON, Playwright requestfinished, CDP loadingFinished and the exact original host-side response body before teardown. | `e2e/browser-transport.test.ts::adversarial: a complete no-store stream reaches EOF and retains its original native response body` |
| SHG-101 | WHEN a no-store response declares twelve bytes but sends only the eleven-byte valid JSON before socket FIN, THE browser transport test SHALL require stream failure without EOF or successful parsing, original-request ERR_CONTENT_LENGTH_MISMATCH and host-body rejection before teardown. | `e2e/browser-transport.test.ts::adversarial: valid JSON truncated below declared length remains a native transport failure` |
| SHG-102 | WHEN the page aborts the original no-store request after its first six bytes while its next read is pending, THE browser transport test SHALL require AbortError without EOF or successful parsing, original-request ERR_ABORTED with CDP canceled true, and host-body rejection before teardown. | `e2e/browser-transport.test.ts::adversarial: explicit mid-body abort remains cancellation rather than successful EOF` |
