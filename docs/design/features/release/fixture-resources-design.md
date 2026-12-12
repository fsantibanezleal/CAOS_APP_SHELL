# Proposed component-fixture resource qualification

Status: approved design, implementation qualification pending. Issue #269. This design is separate from the unresolved initial-navigation timeout. It claims neither a timeout cause nor a correction of that failure. The existing release reservation is unchanged.

## Problem, evidence and requirement identity

The generic component harness serves `styles.css` as raw text. Its first import resolves to `/katex/dist/katex.min.css`, but the server has no such resource route and returns its HTML navigation fallback. The separate document-layout fixture does the same while rendering a real `Equation`. Its existing assertions measure caption/document/reference layout, not font loading. The rendered-label scale test uses explicit SVG text and does not depend on KaTeX font metrics. These distinct contracts must not be conflated.

The source inventory contains 20 raw-stylesheet readers: 19 direct HTTP providers and one indirect consumer. Eighteen direct providers have no KaTeX resource route; the Tier provider serves the CSS and fonts explicitly. The complete direct-provider adoption set is `architecture.test.ts`, `categorical-solo.test.ts`, `charts.test.ts`, `chips.test.ts`, `doc-layout.test.ts`, `executive-view.test.ts`, `fill-floor.test.ts`, `fill-flow.test.ts`, `harness.ts`, `knob.test.ts`, `landing.test.ts`, `log-parity.test.ts`, `navigation.test.ts`, `parity.test.ts`, `plot-note.test.ts`, `plotCaption.test.ts`, `rail.test.ts`, `tier-harness.ts` and `ymarks.test.ts`, all under `e2e`. The indirect `fill-focus-containment.test.ts` inherits the generic correction; its special CSS and all containment assertions remain unchanged.

The requirement is **SHR-006**. Its identifier was reserved after design review, and the live row accompanies the actual implemented test files. The pre-code proposal added no fictitious test binding.

Proposed EARS contract: WHEN a component fixture serves shell styling, THE fixture SHALL serve the installed locked KaTeX stylesheet and every referenced font as the exact known bytes with the correct MIME, refuse missing or undeclared resources without an HTML substitution, retain supported document navigation, and establish the required Equation font faces as loaded rather than accepting fallback alone.

## Selected architecture and data contract

Use one private Node/TypeScript helper, planned as `e2e/fixture-resources.ts`, shared by all 19 providers. It is test infrastructure and is excluded from the npm package's public exports/files. Load the installed locked KaTeX CSS and its finite referenced-font set into a read-only pathname-to-buffer/MIME map before a fixture begins listening or launches Chromium. Cache that initialization within the test worker. A missing declared file or unexpected CSS resource reference rejects initialization; no partially initialized fixture is served.

The current dependency is KaTeX 0.19.0, MIT, already pinned in the source lock and installed by normal `npm ci`. Its actual inventory is 24,793 CSS bytes, 60 referenced font files for 20 faces and 1,076,572 font bytes: 1,101,365 payload bytes total. These are measured file sizes, not a startup or throughput result. The CSS SHA256 is `d4ab5b8ee16989b070cdb0ea24bd6ad48fc8df1b787f280f29d3ae4f959f2c00`. Keep the original CSS bytes at `/katex/dist/katex.min.css`; its unchanged relative font URLs then resolve under `/katex/dist/fonts/`. Serve all referenced `.woff2`, `.woff` and `.ttf` bytes from the installed dependency, without committing or repackaging fonts in the repository.

The helper reads only trusted package-relative inputs during initialization. CSS references must be finite local `fonts/<known-basename>` entries with allowed font extensions; reject external references, malformed entries and undeclared files. Map each known canonical request pathname to its already-loaded bytes. An incoming URL is never joined to a filesystem root or used for a file read. Malformed/unknown/encoded resource spellings are refused; query strings cannot change the mapped asset. File bytes and MIME are separate parts of the contract.

| Request class | Behavior |
|---|---|
| Known pinned CSS, GET/HEAD | 200 with exact bytes and `text/css; charset=utf-8`; HEAD has no body. |
| Known pinned font, GET/HEAD | 200 with exact bytes and `font/woff2`, `font/woff` or `font/ttf`. |
| Declared resource absent during initialization |Reject before listen/browser launch; preserve the error. |
| Unknown path within the reserved KaTeX namespace | 404, including requests that claim to accept HTML. |
| Existing explicit entry/style/fixture asset |Existing caller handles its known route and content; preserve its assertions and deliberate fault data. |
| Supported document navigation |After known resources, a GET/HEAD document/HTML request on a non-resource, extensionless path retains the existing SPA HTML fallback, query and deep-link behavior. |
| Undeclared non-navigation resource | 404; never 200 HTML pretending to be CSS, script, JSON, image or font. |
| Unsupported method | 405 with no fallback document. |

Order is important: check the method and reserved KaTeX namespace; allow the caller's existing declared entry/CSS/extra assets; then decide document navigation versus404. A general unknown-resource guard must not intercept a caller's legitimate `/consumer.js` or special baseline stylesheet before that caller handles it. Preserve custom `files` mappings and the matched no-mobile-rule stylesheet. The Tier provider switches its private stylesheet link to the canonical path and shares the helper, replacing its separate URL-derived font-file reads. Its uPlot/chart CSS composition stays unchanged.

## Alternatives and resource requirements

| Alternative | Decision |
|---|---|
| Finite in-memory map of installed bytes using the existing Node HTTP stack |Selected: one auditable resource contract, no request-time filesystem access and bounded payload. |
| Mapped lazy file reads/cache | Rejected for this scope: lower initial payload allocation, but more partial-initialization, concurrent-read and delivery-failure states for only 1.1 MB of data. |
| Rebuild every small fixture as a full product-style esbuild asset site |Retain for G15/packed consumer acceptance; not selected for this component correction because it couples every small fixture to an additional build/output lifecycle. |
| Copy the existing Tier handlers into each provider |Rejected: duplicates policy and retains divergence. |
| Add another server/runtime or a compiled/GPU backend |Rejected: no demonstrated computation bottleneck and unnecessary dependencies. Existing Node buffers/maps match the actual workload. |

Acceptance budgets are at most 2 MiB of asset payload per worker, zero filesystem reads on a mapped request after initialization, and process/module-cold resource initialization p95 at most 1 s on the development host. OS cache is uncontrolled unless separately measured; never label this disk-cold. Payload excludes JavaScript bundles and runtime/object overhead; do not claim 2 MiB total process memory. Measure cold and cached paths separately on the actual 60-file dependency, retain Node/host/cache conditions and process memory observations, and compare matched old/new fixture startup. These budgets are prospective, not measured results. Existing browser navigation/selector deadlines and all layout/font floors remain unchanged. A dependency change requires a new inventory and qualification rather than an unsupported size or speed claim.

## Required browser font evidence

Use a private `e2e/font-evidence.ts` collector/checker. Attach collection before navigation, restrict it to the known public fixture resources, and retain status/MIME/body-hash evidence without logging bodies or headers unrelated to these assets. Await all required response-body observations; an unavailable body is an explicit failure. Compare fetched bytes to independently read installed-package inputs.

In the owning Equation fixtures, require nonempty `document.fonts.load` results whose family/style/weight match the expected face and whose status/loaded promise establishes success. For representative variables/operators, require KaTeX_Main regular 400 and KaTeX_Math italic 400, and verify the relevant rendered spans' computed families. Empty matches or fallback-only success are failures. `document.fonts.ready` or `document.fonts.check` alone is insufficient. The existing radical SVG/path dimensions, caption layout and all other geometry assertions remain in force.

The Tier `open` method collects resource evidence before its existing goto and may return that additional private evidence with its current page/context/errors. Existing callers retain their behavior. The positive D2 assertion must stop globally discarding generic resource-load errors; valid known resources should produce none. Negative controls explicitly assert their intended resource failure. Do not weaken any error, layout or font threshold to make corrected font loading pass.

## Falsifying controls and planned test bindings

Planned private files are the two helpers above, `test/fixtureResources.test.ts` for Node/HTTP contracts and `e2e/fixture-resources.test.ts` for actual browser controls. Proposed test names begin with SHR-006 but do not exist yet and are not live requirements:

- `SHR-006: pinned KaTeX resources retain bytes and MIME with safe request classification`.
- `SHR-006: missing known resources refuse before serving a fixture`.
- `SHR-006: Equation uses required loaded KaTeX faces and exact resources`.
- `SHR-006: missing and wrong-MIME resources fail qualification while navigation remains supported`.

Run the new HTTP/font contract against the actual unchanged c431 generic and document fixtures for meaningful old-source rejection: their KaTeX route provides HTML instead of CSS. Do not manufacture that red by changing product CSS or making an unrelated assertion fail. The corrected fixture must pass the same contract.

Independent test-only broken-response controls cover missing CSS, missing required font, wrong CSS MIME and wrong font MIME. Wrong-MIME controls must be rejected by explicit resource validation even if Chromium accepts/sniffs usable bytes; do not assume browser rejection. A missing/HTML stylesheet may make `fonts.load` return no matching faces, which must fail. Missing local package files are tested in an owned injected/copy input, never by deleting from the installed qualification dependency. Positive navigation controls prove root/deep links, query parameters, entry scripts and special fixture assets still work; unknown resources and path-normalization variants remain refused. The helpers/fault controls have no production package path.

After approval, implement this exact contract, add the live SHR-006 row with actual tests, run unit/resource/owning browser controls and preserve old/new outcomes. Freeze the later integrated source, including independently reviewed dependency work, then perform fresh normal locked install, complete unit/browser/G15 suites and packed-template/native consumer acceptance. Diagnostic passes do not replace plain final qualification. Neither this design nor a resource correction explains the prior navigation timeout.
