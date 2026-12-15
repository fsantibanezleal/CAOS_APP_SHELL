# Component-fixture failure ownership

SHR-008, issue 272. This is private browser-test infrastructure, excluded from the package's public exports and distributed files. It does not change shell components, fixture payloads, browser options, assertion thresholds, navigation deadlines or successful close ordering. A first navigation timeout's cause remains unestablished.

## Ownership and failure contract

One lexical `withFixturePages` scope owns returned page handles. `owner.own(await browser.newPage(originalOptions))` registers the returned page before optional observation. A rejected creation before registration is unobservable to this helper; every failure record retains that limitation and never invents an unowned-creation count.

`owner.close(page)` starts the original close once. A body error is preserved by exact identity while all other known open pages receive one close attempt. An already attempted close is observed rather than retried. Paired acquisitions share the same scope, including initialization before a helper returns its page. Existing page-finally cleanup is represented by the scope so a cleanup rejection cannot replace the primary body failure.

Failure administration has one 2000 ms wait deadline for the whole scope, measured from catch. It adds no navigation, readiness or assertion time. Pending, rejected and unknown closure states remain explicit, and timer scheduling delay is reported rather than treated as a real-time guarantee. Every started close keeps a rejection handler after the wait ends. File-level browser/server shutdown remains the final owner. No foreign page/context sweep occurs.

Invalid, backward or unavailable observation-clock readings retain the last accepted finite nonnegative monotonic reading and mark clock evidence incomplete. The requested remaining cleanup wait is explicitly clamped to [0,2000] ms. Elapsed values from a faulted clock remain incomplete; they are not represented as trustworthy duration measurements.

## Bounded observations

Passive browser events and owned-loopback server HTTP start/finish observations enter a 256-event ring. Only fixed event/path categories, local numeric IDs, finite status/method fields and relative monotonic times are retained. The diagnostic strings for a failure total at most 64 KiB, with dropped/ignored counters and bounded cleanup detail. Successful tests emit no helper diagnostics, although passive callbacks still cost CPU.

Raw URLs/queries, headers, bodies, arbitrary errors/console text, external traffic and credentials are excluded. Device, API or randomness-service capture is outside this helper's scope. A pageerror is an event count, not stored exception text. A server response-finish is a local milestone, not proof that a browser received bytes. Observation failure marks the record incomplete without preventing known-page cleanup or replacing the original test error.

## Verification and remaining limits

`test/fixtureLifecycle.test.ts` covers exact failure identity, paired acquisition, at-most-once close, hung cleanup, pre-handle unobservability, observation/getter/sink failures, privacy, finite output and successful argument/order fidelity. `e2e/fixture-lifecycle.test.ts` uses explicit wrapper-boundary faults with real acquired pages and independently observes close events, local closed state and convenience-context counts. Those controls do not claim a naturally reproduced browser stall.

The original callback control must reject the affected legacy ownership behavior rather than merely fail to import this helper. Observer overhead and the full existing browser workload require separate measurements. Complete plain browser qualification, gate self-test and exact packed/installed consumer acceptance remain release gates; a diagnostic pass or isolated ownership control does not replace them.

## Final observation and clock qualification

Failure finalization disposes Page, browser and HTTP observations idempotently before reading final local closure/time state and snapshotting flags. Every disposer is attempted once even if another throws. Observer-disposal incompleteness is distinct from known-page closure evidence. A throwing isClosed getter records null/incomplete evidence, not a proved page leak. Successful bodies retain their result and emit no helper diagnostics despite a best-effort disposal fault; this behavior does not certify observer-disposal completeness.

Clock readings use a finite nonnegative last-good monotonic fallback. Unsafe raw or relative-microsecond values mark clock/observation evidence incomplete; saturated timestamps are not accurate measurements. The requested whole-scope administrative wait remains finite in [0,2000] ms. A first diagnostic-sink failure must be reflected in any later delivered failure record. An always-failing sink cannot guarantee delivery.

Custom opaque subscribeHttp hooks must undo partial subscription effects before throwing, or return their disposer. No generic cleanup of hidden side effects is promised. Default Node HTTP channels require version-specific compatibility qualification; their built-in HTTP channel status is experimental. Synthetic pre-handle browser controls own only the earlier known page; a separate paired-body control acquires two genuine convenience pages before an explicit body fault.

## Fixed collector storage

The collector uses256 fixed circular slots and creates a fresh object per accepted event. Its failure snapshot is the exact chronological newest256 records with the same dropped count. Byte-cap trimming operates on a separate ordered snapshot. Fixed path/error lookup tables contain frozen primitive values; the hoisted font regex is nonglobal. WHATWG URL normalization, exact origin/category checks and all privacy/clock/ownership/disposal semantics remain unchanged.

This is a source-informed collector candidate following a retained negative overhead pilot. Its storage mechanism is not evidence that the prior implementation caused a measured tail or the first browser navigation stall. Exact JSON/reference equivalence, existing fault regressions and a separately reviewed fresh-source performance measurement are required. No speedup or accepted performance target is asserted by this design text.
