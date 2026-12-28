## [0.27.000] - 2026-12-28

### Added

- StoryFrame supports an opt-in evidence disclosure with reciprocal selection, keyboard focus restoration and a responsive layout. G21 measures the disclosed state and verifies that its controls work (#311).

### Adoption

- Pin shell 0.27.0 exactly. Run the packed-consumer acceptance and the full local browser and G15 gates before release.
## [0.26.008] - 2026-12-23

### Fixed

- The gate brings an element taller than the space below the sticky header in by its start, not by its middle, so G6 no longer reads "nothing is drawn" in a tall view whose chart is at its top (SHG-118, #234).
- G21 measures the story's share of the viewport, headline, stage and panel and step count in every language of the run at the primary size, not only in the first (SHG-119, #303).
- A control with rounded ends counts again at every fractional offset: its corner hit tests are taken inside the painted shape (SHG-120, #302).
- G21 no longer reports an interaction as not measurable when it is under the browser's 16 ms reporting threshold or its entry arrives late: it waits up to 2 s for the entry, and judges a click without one by the frame its own listener saw. A click that never reaches the page still fails (SHG-121, #301).

### Adoption

- Only `gate/` changes; the components and their styles are those of 0.26.7. A product whose story keeps its floor only in the first language of its gate run fails G21 after adopting this release: shorten the text that takes a second line.

## [0.26.007] - 2026-12-16

### Fixed

- Remove setup-node registry authentication configuration from the OIDC publishing job so npm can exchange its GitHub identity. Public dependency installation uses the default registry (#296).

## [0.26.006] - 2026-12-16

### Fixed

- Keyboard navigation in a UPlotChart retains the requested observation when records share a plotted coordinate. The readout and cursor callback identify the same record without altering measurements (SHC-109, #288).
- The SHW-075 browser fixture normalizes CSS line endings before counting its rule, so the same assertions run on Windows and Unix checkouts (#290).

### Adoption

- Pin shell 0.26.6 exactly. Verify the installed package in the complete template and product gates before release.

## [0.26.005] - 2026-12-12

### Fixed

- Contained immersive stories keep their stage inside tablet viewports above 760 px, even when the evidence panel contains more controls than fit. The panel scrolls independently instead of enlarging the drawing beyond the screen. Phone story flow and ordinary tablet document scrolling retain their existing behavior (issue #246, SHW-071).
- Scene callout values and units wrap inside their measured cards at narrow widths, preserving complete quantities instead of an ellipsis. The measured header band follows the resulting card heights. G21 now refuses hidden, clipped or mismatched value/unit content even when its data attributes remain complete (issue #248, SHW-072).
- Documentation and CSS comments reflect the intentional full-width DocPage behavior required by amended ADR-0017; the layout itself is unchanged.
- Gate self-tests require an external scratch root and accept a validated scheduling cap for shared devices. Test coverage, matrix dimensions, assertions and timeouts are unchanged (issue #254, SHR-005).
- Required gate captures use unique exclusive paths and an append-only state/byte/hash ledger. Distinct executive tabs and normal/wide Focus states are retained. Screenshot failures report G14, failed-state images remain inspectable, and final verification occurs before verdict/counts. Native PNG bytes require matching CSS dimensions and bounded valid decompression/scanlines in addition to CRCs. Index/report write failures cannot leave an accepted completion marker (issue #249).
- The development/test Router baseline is exact 8.5.4; the library's consumer peer ranges remain unchanged. The previous lock reported development dependency advisories with different exposure conditions, including server-rendering features and browser route matching. No exploitation claim is made (issue #251).
- On phones, filling PlotCard figures contain every drawing region while preserving the mobile body-height clamp and the existing parent scroll owner. G6 measures direct-region containment so an oversized body cannot evade its frame check (issue #259, SHW-075, SHG-101).
- Component fixtures serve the exact locked KaTeX CSS and fonts with correct MIME and explicit missing-resource refusal. Equation checks require loaded font faces and reject fallback-only or wrong-MIME evidence; supported document navigation and existing layout thresholds are retained (issue #269, SHR-006). This correction does not establish the cause of an earlier navigation timeout.

- Component-fixture failures preserve their original error and attempt cleanup once for every known owned page, including initialization and paired acquisition, with explicit incomplete states and bounded public-fixture lifecycle metadata (issue #272, SHR-008). Collector storage uses fixed circular slots with fresh events and unchanged chronological evidence; fixed classifiers are shared without changing URL/privacy semantics. Final metadata includes observation teardown and clock loss without inferring a page leak; invalid clocks cannot extend the administrative wait. Successful browser options, assertions and deadlines are unchanged; this does not establish the cause of an initial navigation stall.

- The development browser toolchain pins Playwright 1.66.0 and adds native original-request controls for complete no-store streams, declared-length truncation of valid JSON and explicit cancellation (issue #268, SHG-110 to SHG-112). Server cache policy and navigation waits/deadlines are unchanged; the cause of issue #255 remains unestablished.
- G21 requires at least three visible anchored callouts in every story size, theme and language. Separate Spanish fixtures now exercise genuine card overlap and unavailable callout layers without substituting one failure for the other (issue #273, SHG-100).
- Package license metadata now agrees with the existing Apache-2.0 LICENSE; the authoritative license bytes are unchanged.

- Native transport test compilation declares exact @types/node 24.19.5 with locked undici-types 7.24.6 instead of relying on absent ambient Node API declarations. Both are development-only type packages; runtime, public peers, assertions and browser prerequisites are unchanged. The earlier strict native check failure and all pending successor gates remain explicit (issue #268).

### Adoption

- Pin 0.26.5 exactly and rerun the complete installed-package gate. Products using `contain` with `immersiveRoutes` receive the tablet containment correction without a local CSS override.
- Run each gate with a fresh external output, for example `npm run gate -- --out <temp-root>/<product>/<run>`. A reused manifest, report/index or nonempty capture folder is refused without deleting prior evidence. Retain and inspect the new `captures.jsonl`, its report reference and every selected image; successful-attempt and retained-image counts can differ when a changing state produced a diagnostic image.
- The complete template gate must pass on the packed candidate before shell publication, then again on the exact published package before template release and product adoption. Existing navigation/layout/check timeouts and capture-selection scope remain binding. These notes describe unreleased source, not a published or accepted release.

## [0.26.004] - 2026-11-30

### Fixed

- Executive causes can declare an unquantified contribution with `weight: null` and a bilingual evidence note. The view shows "Not quantified" or "Sin cuantificar" without a percentage or bar. Known numeric contributions retain their validation and rendering. This fixes the mining learning book's inability to describe documented causes without inventing causal shares (issue #241, SHD-089 to SHD-092).
- Executive schema, TypeScript validation and measured gate use contract 2.1.0. Evidence notes require one sentence of eight to thirty words in each language; optional notes on numeric rows also render and pass the same writing checks.

### Adoption

- Existing numeric executive documents remain valid. Products with unmeasured shares can use the new null state and must provide its evidence note. Pin 0.26.4 exactly and run the complete installed-package gate before adoption.

## [0.26.003] - 2026-11-22

### Changed

- `CaseFocusConfig.railLayout: 'disclosure'` gives Focus a full-width stage and a localized Controls button that opens the existing right-hand parameter column. Hidden controls remain mounted, preserve their state and leave the keyboard sequence. The default docked layout and Escape return behavior remain supported.
- `CaseFocusConfig.stage` lets products keep the App on its selected context while Focus displays a separate visualization; case, group, sub-view and return state remain unchanged.

### Fixed

- Filling bar charts measure their drawing slot before paint when zoom controls or readouts change its height, preserving the full plot without transient overflow.
- Same-document Back and Forward restore the Focus frame and uncontrolled Surface view from the visited URL, preserve replace-only history, and call the Focus observer once per transition.
- Stage size comes from the layout border box, so a temporary parent transform cannot leave a permanently undersized scientific drawing after a guided-story transition.
- Scene callouts remain hidden until the stage has positive measured dimensions. Their card observations and settled band calculation start with the measured frame, preserving the existing startup and resize controls.

### Adoption

- Products that need a full-width Focus drawing may set `focus.railLayout` to `'disclosure'`. Re-run the complete installed-package gate and inspect the scientific subject and control interactions in each supported viewport.

## [0.26.002] - 2026-11-15

A defect of 0.26.1 itself, found by CEFOP_DinHot's gate on it, with a test that fails on 0.26.1 (known defect 70).

### Fixed

- A filling `UPlotChart` keeps the keyboard's crosshair when its readout grows (known defect 70, SHC-107). Since 0.26.1 the readout wraps. A keyboard reading longer than the hint grows the readout, so the plot of a filling chart shrinks, and `UPlotChart` rebuilds its uPlot instance on a new size. The rebuild put back a zoom but not the keyboard's position, so Home and End read the hint, and DinHot's Pareto view at 390 px failed G20 ("the arrow keys do not move the crosshair"). The keyboard's position is now placed again on the new instance; this also covers a resize, theme change or language change while the reader is on a point. `BarChart` kept its bar already, and its test now proves it.
- The browser test suite launches Chromium with no proxy (known defect 69 in the shell's own tests): every `e2e/` page is served on the loopback, and on a machine that auto-detects its proxy a new context's first navigation could exceed its 30 s limit.

### Adoption

- No product change. A product on 0.26.1 moves to 0.26.2.

## [0.26.001] - 2026-11-15

Two open known defects of 0.26.0, both found while gating CEFOP_DinHot 0.02.003, each with a test that fails on 0.26.0 (known defect 45, issue 224; known defect 69, found by CAOS_ChancaDEM).

### Fixed

- The readout of `UPlotChart` and `BarChart` wraps and never cuts its text (known defect 45, SHC-106, issue 224). On 0.26.0 it printed one line and cut the rest with an ellipsis. In a chart narrower than its text the reader lost the end, and the gate's document walk counted no chart whose text it could not read whole. The Spanish hint at rest, "Pase el cursor sobre el gráfico para leer los valores", is 345 px wide, and a `PlotCard`'s plot body is 329 px at 390 px. CEFOP_DinHot's two robustness charts counted 0 at 390 in Spanish (ADR-0017.2, "0 charts, the floor is 1"). The bar chart's English hint is cut the same way in a 280 px card. While the chart keeps its width, its language and its zoom, the readout keeps the tallest height it has reached (`useReadoutHeight`, internal). A filling chart's plot takes the height the readout leaves, so a readout that grew and shrank with the pointer would resize the plot under it, and at the plot's lower edge the pointer would fall out of the plot and back in. A new width, language or zoom measures it afresh.
- The gate launches Chromium with no proxy when its target is on the loopback, so proxy auto-detection no longer holds the first request of every browser context (known defect 69, SHG-095). On the default device each context waited 21.1 to 22.3 s, against 11 ms with no proxy. A remote `--url` keeps the machine's proxy resolution (`gate/launch.mjs`).

### Added

- Gate plants `legit-chart-narrow-hint` and `legit-bars-narrow-hint`: a robustness area whose only chart, a line chart or a bar chart, is 280 px wide counts toward the floor at 390 px in both languages (red on 0.26.0: 0 charts).

### Adoption

- Known defect 45: no product change. A chart's readout may take two lines or more in a narrow chart, and a filling chart's plot is that much shorter. A product that shortened a `hint` or a `readout` text to fit one line may write it whole again.
- Known defect 69: no product change. A product's own browser checks keep their `--no-proxy-server` (the template's and CAOS_ChancaDEM's); the gate no longer needs it from the product.

## [0.26.000] - 2026-11-11

Eight open known defects of shell 0.25.0 and G21's frame-rate tolerance, each with a test that fails on 0.25.0 (known defects 63 to 67, found by CEFOP_DinHot and CAOS_ChancaDEM, issues 211 to 214; known defects 50 and 68, found by CEFOP_DinHot; known defect 43, found by CAOS_Contraste).

### Added

- `UPlotChart` `x.timeZone?: 'UTC' | 'local'` for a time axis (default `'UTC'`; known defect 43, SHC-105). The axis, the readout, the data table and the summary read the epoch seconds in that time zone; `formatTime` takes the same argument (default `'UTC'`). A time axis declares the labels it drew in `data-x-time-labels`.
- Gate plants: `showcase-legit-p05-33ms` and `showcase-p05-50ms` (G21's frame-rate floor on a fifth-percentile interval of 33.4 and 50 ms); `surface-focus-hud-covers` (a visible control under the Focus HUD fails G18) and `surface-legit-focus-hud-clipped` (the same control clipped out of sight by its own scrolling panel passes); `legit-deck-fits-wide` (the executive view's five-card deck walked at 1600 x 900).

### Fixed

- A filling `PlotCard` keeps its header at its natural height when its content is taller than the card (known defect 63, SHW-064, issue 211). `.caos-plot-head` is `flex: none`; on 0.25.0 it shrank to its 1.5rem min-height (24 px) and its wrapped badges ran under the body.
- A `marks` entry that moves redraws the chart instead of rebuilding it (known defect 64, SHC-104, issue 212). The mark's x left the chart's structure key and is read by the draw hook; the keyboard crosshair and its readout work while a mark moves every frame (on 0.25.0 ArrowRight left the readout on its hint) and a change of the series still rebuilds.
- The header `SceneCallouts` band is reported only for a settled layout (known defect 65, SHW-065, issue 213). A card's height counts only when it was measured at the width the card is drawn with now, and the layout must hold for one frame; `onLayout` fires once per real change and `--caos-callout-band` holds the last settled band, unset before the first. On 0.25.0 a stage that opened at 0 px reported 364 px and then the settled 87 px.
- A `CardDeck` whose cards all fit is a row (known defect 66, SHG-092, issue 214): `data-deck-mode="row"` without the carousel role, name and keys, so the document walk no longer throws "document carousel has no traversal control" at 1600 px and wider. A deck that hides cards keeps its controls and its carousel mode.
- A scene callout draws its value on its own row under the eyebrow (known defect 67, SHW-066); the trend glyph keeps its column. On 0.25.0 a 7-character value left a 22-character eyebrow a column of about 55 px at 164 px, four lines tall.
- G18 judges a Focus instrument control covered by the Focus chrome on the part of its box a reader can see, the box cut by the clip of every overflow ancestor up to the instrument (known defect 50, SHG-093). On 0.25.0 a control that its own scrolling panel had not scrolled to, lying under the HUD tile's box, was reported.
- A time axis of UTC days reads the right day west of UTC (known defect 43, SHC-105): on 0.25.0, in America/Santiago, 2022-01-03 read "Jan 2, 2022" and "2 ene 2022" in the readout and the data table.
- The browser test runner runs one test file at a time (`--test-concurrency=1`): concurrent files timed out at local browser navigation.
- `formatNumber` keeps one `Intl.NumberFormat` per locale and options instead of building one per call (known defect 68, SHN-010): on CEFOP_DinHot's story step at 1280 x 800 it took 255 ms self time of a 1.6 s G21 sample, through the accessible tables that format every point and cell. The text is byte-identical for every branch in en and es.
- G21 judges the story's 30 fps floor as a fifth-percentile frame interval of at most 1000/30 + 1 ms (SHG-094). Frame intervals are quantised to the display's vsync: a frame held for two vsyncs at 60 Hz is 33.3 ms, and 0.1 ms of timestamp jitter read the same frame pattern as 29.94 fps (fail) or 30.03 fps (pass). A 33.4 ms interval passes; a 50 ms one (three vsyncs) still fails, and the message names the interval and the rate.
- G20 starts its keyboard check at Home so a prior hover on the first chart point cannot cause an erroneous movement failure.

### Adoption

- Known defect 65: drop any product-side hold of the band (a delay or a "band held for N ms" check before mounting or padding a drawing; CEFOP_DinHot 33d10c5, CAOS_ChancaDEM 5d28228). Read `--caos-callout-band` with a fallback (`var(--caos-callout-band, 0px)`), since it is unset until the first settled layout.
- Known defect 67: eyebrows may be long again; the value no longer shares their row. A card is one value row taller than on 0.25.0, which the measured band already reserves.
- Known defect 43: a time axis now reads its epochs as UTC by default, so a document day passed as UTC midnight reads as that day everywhere. A product that passed the reader's local midnight to work around it (CAOS_Contraste `daySeconds`) passes UTC midnight again; a product that plots real local instants and wants the reader's time zone sets `x.timeZone: 'local'`.
- Known defect 50: no product change; a product that moved a control to keep it off the HUD's box (CEFOP_DinHot) may put it back.
- Known defect 68: no product change; a product that cached its own formatters to work around it may drop the cache.
- G21 tolerance: no product change; a product whose G21 failed only on the jitter step (a fifth-percentile rate of 29.9 fps from 33.4 ms frames) now passes.
- Known defects 63, 64 and 66: no product change. A product may remove a workaround it kept for them (DinHot's pause of the bead on the reader's key, dd10e08; its hold card trimmed to fit, 30ae0c4, may stay).

## [0.25.000] - 2026-11-08

Two gaps that CEFOP_DinHot's full gate found on its release build (shell 0.23.2; CAOS_APP_SHELL#207, #208; known defects 61 and 62).

### Added

- `VariantBar` `layout?: 'chips' | 'select'` (default `'chips'`, markup unchanged; known defect 61, SHW-063, issue 207). `'select'` draws the variants as one native select with the shell's display, the active variant's full label shown whole and wrapping inside the rail, and keeps the title with its count, the lane badge, the active variant's note, `data-variant-bar`, `data-variant-count`, `data-control="variant"`, the keyboard of a native select and the disabled options. A list of 14 long-named variants fits a 232 px rail at 1280 x 800 in en and es and in the wide-font pass (as chips it scrolled the rail: G5 441, ADR-0071.6 266 and G18 14 findings on DinHot).
- `SelectDisplay` (`src/lib/SelectDisplay.tsx`, internal): the display of the case select, extracted so `CaseSelector` and `VariantBar` share one component; the case select's markup and behaviour are unchanged.
- Gate plants: `variants-long-chips` (the long list as chips fails ADR-0071.6), `legit-variants-select` (the same list in `layout: 'select'` passes), `legit-chart-in-document`, `legit-chart-pointer-redispatch` and `chart-readout-scroll-move` (the document walk on a long page with a chart).

### Fixed

- A chart's readout no longer changes when the page scrolls under a resting pointer (known defect 62, SHC-103, issue 208, ADR-0017.2). The browser re-dispatches the pointer position (a mouseover, mouseenter and mousemove at the same client coordinates) to the chart that came under it, and sends a mouseleave at the same coordinates when the scroll takes the plot away; `UPlotChart` moved its cursor and readout on both, so the gate's document walk reported "document text changed during traversal" (reproduced on the shell's own fixture, three tabs of /experiments). `UPlotChart` now changes its cursor and readout only on a real pointer move, an enter or a leave by moving, or the keyboard; the held leave is applied at the next real move of the pointer, and a touch or a pen is never judged.

### Adoption

- A product with a long or long-named variant list sets `layout: 'select'` on its `variants` prop (`CaseWorkbench` forwards it to `VariantBar`); nothing else changes. A product with a short list keeps the chips.
- Known defect 62: no product change. A product that worked around it (a pointer moved off the document before the walk, a readout excluded from the walk) removes the workaround. A chart scrolled away from a resting pointer keeps its last reading until the pointer next moves, leaves by moving, or the keyboard acts.

## [0.24.000] - 2026-11-08

Four defects that an ADR-0082 review of CAOS_ChancaDEM on 0.23.2 found (CAOS_MANAGE `wip/chancadem/viz-review-2026-11-07.md`, findings M11, M1, M3, m4).

### Fixed

- A scene callout no longer shows its state by colour alone (known defect 58, SHW-059, ADR-0082 rule 8). Every `SceneCallouts` card carries a state label, a word in the page language with a glyph of its own shape (en normal, warning, alarm, selected, inactive; es normal, aviso, alarma, seleccionado, inactivo), marked `data-callout-state-label`, on a row of its own; the border colour stays. A callout without a recognised state gets no label (G21 already fails it). The eyebrow wraps instead of ending in an ellipsis: on the shell's own fixture the Spanish eyebrows were cut by 19 to 58 px at 390 and 1280 px.
- G21 measures the callouts at every size, theme and language of the gate matrix (known defect 59, SHG-090). Its callout checks (value and unit, state and state label, provenance, the 8 px clearance of the own anchor, no overlap, inside the stage, one leader per callout, no horizontal overflow) ran at the primary size, first theme and first language only, so ChancaDEM's cards overlapped by 2 to 6 px at 390x844 and in Spanish while the gate passed. The interaction, motion and performance checks stay at the primary size. The report lists the measured contexts (`storyContexts`). A new G21 check fails a callout whose state label is not visible (SHG-091).
- Header callouts are laid out on their measured heights, in the order of their anchors (known defect 60, SHW-060, SHW-061). `layoutCalloutHeader` placed the cards in declaration order on nominal heights (68 px, 54 px compact), so a card that grew when its source wrapped covered the next row and a card anchored at the right could sit at the left with its leader across the subject. The layer now measures its cards (ResizeObserver) and lays them out again when a height changes; `layoutCalloutHeader(items, width, height, compact, heights?)` reads the cards in anchor x order (stable for equal x), sizes each row by its tallest card, takes the slot order with the fewest crossing leaders (the anchor order winning every tie) and narrows a compact card to the cell, never over its neighbour. `layoutSceneCallouts` takes the same optional `heights`.
- At a phone width every verb of the story stepper is whole (SHW-062, review m4). A step is at least as wide as its number and verb and never wider than the row (a longer verb wraps inside its step, so a platform with a wider system font shows it whole too: the first candidate's main CI on Linux overflowed a 320 px row), the row scrolls on x, and `StoryFrame` brings the active step inside the row whenever it changes (keyboard, autoplay, deep link).

### Added

- `SceneCallouts` `onLayout?: (info: { bandHeight: number }) => void` and the CSS custom property `--caos-callout-band` (px) on the header layer: the distance from the top of the layer to the bottom of the lowest card after layout.

### Adoption

- Known defects 58 and 59: no product change beyond the product's own gate run on this release; a product that drew its own state word or glyph in the eyebrow to work around defect 58 removes it. A product whose cards overlapped only on a phone or in Spanish now fails G21 there and fixes its layout.
- Known defect 60: a product that reserves a header band reads `--caos-callout-band` (CSS) or `onLayout` (JavaScript) instead of a band computed from the nominal 184x68 or 164x54 cards, and drops any local reordering of its callouts by anchor x.
- The phone stepper: no product change; a product that shortened its step verbs to fit the 90 px columns may restore them.

## [0.23.002] - 2026-11-07

### Fixed

- A story panel taller than the layout no longer shrinks the step row (known defect 57, SHW-058). `.caos-story` is a flex column and `.caos-story-layout` takes its content as its flex basis, so a tall evidence panel overflowed the column and every item shrank in proportion; the step row scrolls on x, so its automatic minimum height is 0, and it lost height (51.5 px to 10.7 px in the plant, 4 to 6 px on CAOS_ChancaDEM's story, where gate G5 failed it as cut tabs). The row is now `flex: none`. A browser test measures the row under a short and a 3,000 px panel at 1024, 1280 and 1440 px.

### Adoption

- No product change. A product that bounded its own story panel to keep the row whole may keep that bound or drop it.

## [0.23.001] - 2026-11-07

### Fixed

- The gate's document walk (`G.readDocument`) verifies a long, fully readable documentation page instead of stopping at a fixed budget of 600 samples and 30 seconds (known defect 55, issue 196). The budget now scales with the document: every scrollport the walk visits grants the samples of its own grid (the positions along its scroll extent, y by x), and the time allowed is 30 seconds plus 500 ms for every sample granted, under two absolute ceilings (20,000 samples, 15 minutes), so a page that never settles still fails with the same message. The report lists the cost of every walked state (`docWalks`: samples and time against the budget earned).
- The same walk counted a dense paragraph as unread when its inline math ended in a subscript and a comma followed at once: KaTeX builds a subscript from tables and an invisible 2px strut (`.vlist-s`) that overhang the math into the text beside it, and the hit test of the comma returned one of them instead of the paragraph. The hit test now looks through an element of the math that paints nothing at that point (no glyph of its own, no background, no border, no drawing) to the element beneath, and judges that by the unchanged rule (viewport, clip, scrollports, hit); math glyphs drawn over text still fail.

### Adoption

- No product change. A product pinned below 0.23.000 for this defect (CEFOP_DinHot, at 0.19.6) can move once a release carries this entry.

## [0.23.000] - 2026-11-06

### Added
- Add the `StoryFrame.mobileStageMinHeight` option for products whose mobile scene, controls and three required callouts need a taller stage. The default remains 300 px and the panel stays below the stage. the product template's story showed the need when the 390 × 844 gate could not keep its plot labels, scrub control and callouts visible together.

## [0.22.000] - 2026-11-06

### Added

- Add explicit `density="compact"` to `Tabs` and `tabDensity="compact"` to `CaseWorkbench`, preserving labels, keyboard behavior and overflow while reducing vertical navigation chrome for short viewports.

### Fixed

- Keep six guided story steps on one horizontally scrollable row at phone, tablet and desktop widths (SHW-055, issue 183).

### Adoption

- Products with short viewports may opt into compact tab rows; default density remains unchanged.

## [0.21.000] - 2026-11-05

### Added

- Add `ShellConfig.immersiveRoutes` for route-specific full-viewport story framing. The route keeps the skip link and product identity on the main landmark while the shell omits header and footer; phone layouts return to document scrolling.
- Add the bounded `railWidth` API to `WorkbenchLayout` and `CaseWorkbench`, with shared compact rail spacing for measured workbench layouts.

### Fixed

- Make a filling `PlotCard` containing a `Stage` and a direct child marked `data-caos-plot-control` allocate drawing height to the stage while keeping the control reachable, with no product CSS override.

### Adoption

- Products use `immersiveRoutes` and `railWidth` for guided full-screen stories and tuned desktop rails, then remove CSS overrides of shell-reserved classes.
## [0.20.001] - 2026-11-05

### Fixed

- Publish the package from the canonical CI build and verify registry SHA-512 integrity, preventing platform line endings from changing the release tarball.
- Normalize padded release versions when matching GitHub tags, and make retries safe for an already-published identical package.

## [0.20.000] - 2026-11-05

### Added

- Add ADR-0082 showcase primitives: direct-link `StoryFrame`, sourced and unit-bearing scene callouts, reciprocal linked scene/panel selection and shared cursor hooks, eased story transitions with an instant reduced-motion path, 3D camera/bounds/rate/explosion/LOD/environment helpers, semantic state and story-accent tokens.
- Add the renderer-agnostic `Scene3DFrame` for full-size product-owned scenes with separate controls, legend and availability; prevent callout cards from covering their authored subject anchors and make G21 fail on planted occlusion.
- Raise the measured App drawing floor to 60% and Focus floor to 80%; extend G21 to check direct routes, 3–6 steps, numeric headlines of at most 12 words, stage/panel geometry, callout value/unit/state/provenance/anchor, reciprocal selection and cursor scrubbing, keyboard navigation, pause-on-interaction, reduced motion, mobile stacking, LCP, FPS, interaction latency and compressed 3D asset size.

### Fixed

- Tighten the contained workbench's vertical chrome so the App stage can meet the 60% visualization floor without removing product navigation or controls.

### Evidence boundary

- G21 checks that the story exposes traceable values, units, semantic states and provenance, and that its linked controls update reciprocally. The product gate still has to establish that each value and source describes its actual scientific artifact; the shell cannot infer product-domain truth.
- The product SDD and visual review remain responsible for verifying that the six views answer their declared domain questions and that uncertainty and before/after comparisons use valid shared scales and data.

## [0.19.012] - 2026-11-01

### Fixed

- Verify complete JSON artifact documents when navigation interrupts a page-owned body read or a conditional response has no body. One bounded GET preserves the observed URL and credentials while removing range/cache preconditions; transport retries are recorded. HTML, empty, malformed and failed responses remain failures.
- Keep artifact validation independent of page-context lifetime without changing readiness declarations, idle-rate limits, traversal rules or component styles.
- Permit the gate self-test to use the configured external temporary root; CI uses its runner temporary root.

### Adoption

- Pin npm 0.19.12 and run the installed gate against the deployed origin. Components and scientific calculations are unchanged.

## [0.19.011] - 2026-11-01

### Fixed

- Measure complete scrollable documents through actual readable viewport evidence rather than treating content below the current position as missing. Long executive briefs, source-link titles and technical areas retain the same content floors and hidden/clipped/font checks (issue #170).
- Retain reached native controls by identity, reject permanent clipping through the full document ancestor chain and reject opaque ancestor covers. Document inspection restores and verifies the original keyboard focus and scrolling state.

### Adoption

- Products pin npm `0.19.11` and run the installed gate against the built site. No component API, style override or scientific-data change is required.

## [0.19.010] - 2026-10-31

### Fixed

- `SurfacePage document` gives a documentation surface a full-column heading and lede, with one root-owned inset and the existing tabs and Focus controls. OreFlow's Introduction needed document framing without a nested page wrapper or product overrides (issue #167, SHD-088). Products adopt the optional `document` prop and remove their document-width workaround; ordinary surfaces retain their current layout.
- Executive illustration checks measure transformed text bounds in the outer SVG viewBox and rendered font size through the complete text-to-screen matrix. Translated, scaled, rotated and nested labels are checked in their actual coordinate space; unavailable geometry fails explicitly. The existing bounds tolerance and 9 px font floor are unchanged (issue #167, SHG-076 to SHG-078).

## [0.19.009] - 2026-10-30

### Fixed

- The normal CaseWorkbench instrument now carries data-instrument, matching Focus mode and the workbench contract enforced by gate G6 (CAOS_APP_SHELL#163; SHW-046). Products on 0.19.9 need no product-side marker workaround.

## [0.19.008] - 2026-10-30

### Fixed

- A narrow scientific grid pushed a `PlotCard` caption 17 px outside its column when a translated lane/provenance badge and the title shared a non-wrapping row (CAOS_Geophysics MT cases at 768 px, dark Spanish; known defect 48, SHW-045, issue #161). Plot titles, actions and badges now wrap inside the card while captions that fit stay on one row. A product on 0.19.8 removes any temporary plot-caption wrapping rule.

## [0.19.007] - 2026-10-29

### Fixed

- The version numbering reads as one release everywhere. npm showed only the semver form (`0.19.6`) while the tags, `VERSION`, the CHANGELOG and the README badge showed the display form (`0.19.006`), and nothing on the npm page said they were the same release: the package shipped neither `VERSION` nor the CHANGELOG. The package now carries both, the README shows the npm badge beside the release-tag badge and states the two spellings, and [`docs/09_versions.md`](docs/09_versions.md) maps every version published on npm to its display form, its tag and its commit, with the numbers that never reached npm (0.04.000; 0.06.009 to 0.06.012) and why. The npm uploads that had no tag (0.1.1, 0.1.2, 0.6.0 to 0.6.4) are tagged at the commit npm records for them; no published tag was moved or deleted. `docs/08_releasing.md` and the SDD state how a release reaches npm today: with the owner's direct-publish token from a clean clone of the tag, because `publish-npm.yml` has never published (every run answered E404 on upload: no Trusted Publisher is configured on the package page). Found by Felipe on 2026-10-29 ("why the numbering is not coherent"); SHR-001 to SHR-004. A product adopting it changes nothing but its pin.

## [0.19.006] - 2026-10-28

### Fixed

- The footer marks the product licence `translate="no"`: a licence identifier is a name, not a quantity, and an SPDX id that carries a version (Apache-2.0, GPL-3.0, CC-BY-4.0) was read as a number with a decimal point by gate G11 on every Spanish page, and could be mangled by browser translation. The licence text is unchanged, the deprecated `footer.license` path gets the same attribute, and no other footer text is marked (base defect BD-1, found by CEFOP_DinHot on 2026-10-28; SHF-037).

## [0.19.005] - 2026-10-27

### Added

- A product opts the notes of its filling cards out of the 35% cap with `data-caos-note-fit` on any ancestor, or `noteFit` on a `CaseWorkbench`, which marks its root: at 1280 px and wider, where the body keeps the stage floor, the note takes the height it needs and shrinks and scrolls in its own box only where the drawing needs its floor; below 1280 px the cap stays. CAOS_Contraste's C04 notes are data the reader needs whole, and the cap cut 9 to 117 px of them while the product could not restyle `.caos-plot-note` (the template's web-baseline guard refuses that) (known shell defect 46; SHC-101).

## [0.19.004] - 2026-10-27

### Fixed

- A lane badge in the workbench rail wraps inside the rail: the Spanish replay label of 0.19.3 ("Reproduce el resultado precalculado") is wider than the 248 px rail and, with `nowrap`, spilled out of it and widened it, so G5 reported "rail element(s) outside the rail" and the case select cut 14 px of content. A badge outside the rail keeps `nowrap` (known shell defect 44; SHW-044).
- Gate G6 judges a drawing only by the part of it inside the viewport, and only when that part is at least the drawing's minimum size (16 px for a canvas or a table, 48 px otherwise). A table card with 5 px of its body inside the fold of a 390 x 844 page was called blank ("table, 337x5 is blank") from a sliver of padding while it renders whole once scrolled to (CAOS_Contraste full gate; SHG-075). A blank drawing inside the viewport still fails.

## [0.19.003] - 2026-10-27

### Fixed

- The shell's own labels read in Spanish on a Spanish page: the lane badges say "Reproduce el resultado precalculado" and "Solo precalculado" instead of "offline", and a reference without a DOI is linked as "enlace" instead of "link" (CAOS_Contraste capture review U16-R3, batches c17 and c24; SHT-011).

## [0.19.002] - 2026-10-25

### Fixed

- Gate G5 now distinguishes controls inside a static content `<header>` from controls inside the sticky site header. The covered viewport area is computed from the actual sticky or fixed header, so document source links remain reachable in the tablet regression (SHG-074).

## [0.19.001] - 2026-10-24

### Fixed

- A filling `PlotCard` on a narrow screen (900 px and below) whose body holds flowing content takes the height of that content and scrolls sideways, instead of the 260 to 440 px clamp with hidden overflow that cut whole tables and their right columns at 390 px (CAOS_Contraste U16-R2b, eight review batches; SHC-100). Flowing content is a table that is the body's own child, or any element marked `data-caos-flow` (a stack of a drawing and its tables, a table in a scroll box, panels of small multiples); a body that holds a drawing alone keeps the clamp; nothing changes at 1280 px. Products stop restyling `.caos-plot-body` to get it (the template's web-baseline guard refuses that).
- An `.equation` that scrolls sideways on a narrow screen fades its right edge and keeps a gap after its end, so the cut reads as more to scroll to (moved into the shell from CAOS_Contraste, which restyled the shell's class; SHC-100).
- The time axis of a `UPlotChart` names months and weekdays in the page language (`es-CL`, `en-US`): a Spanish page read uPlot's English "Jan", "Apr" under its dates (CAOS_Contraste U16-R2b c15 M1; SHC-099). New: `dateNames` in the chart's interaction rules.

## [0.19.000] - 2026-10-23

### Added

- Tier A of the interactive-visualization rubric on every shell chart (the Contraste 1.00.000 capture review, U16-R2). On by default, no change at a call site (SHC-063 to SHC-085):
  - `UPlotChart`: zoom by the wheel (while the chart holds the focus, Ctrl or Meta included, and only while that changes the range; otherwise the wheel, and the browser's page zoom, are the page's), by the brush (a drag under 5 px is a click) and by pinch; pan by Shift and drag and by touch; a visible **Reset zoom** control while zoomed, double-click, `0` and Escape; the keyboard model (arrows move the crosshair and its readout, Home and End, `+` and `-`, Shift and the arrows, Enter picks); one tab stop with an accessible name; a hidden data table and a one-line summary; the zoom survives a theme, a language and a size change. New props `title`, `zoomY` and `zoomOff` (the reason zoom is turned off, 12 letters and digits at least).
  - `BarChart`: a crosshair band and a readout per bar (pointer and keyboard), zoom and pan by category (wheel, brush, Shift and drag, pinch, keys), the reset control, the same tab stop, table and summary; new prop `zoomOff`. Its markup is wrapped in `.caos-bars-host`, with the foot (readout and reset control) under the drawing.
  - Gate G20: every chart is a tab stop with a name, a summary (`aria-describedby`) and a table (`aria-details`); driven once per state it moves its crosshair with the arrow keys, zooms with `+` and with a scripted brush, shows one reset control and resets with `0`; a chart that turns zoom off, an empty reason included, is listed among the waivers (a short reason fails). A hand-drawn SVG chart is not measured (`docs/07_gate.md`). Plants `chart-not-focusable`, `chart-no-name`, `chart-no-table`, `chart-no-reset`, `chart-reset-hidden`, `chart-no-zero`, `chart-no-arrows`, `chart-dead-brush`, `zoom-off-empty`, `zoom-off-unexplained` and `bar-repeat-ticks`.
  - Text kit: `niceStepAt`; `repeatedLabels` moves to it (still exported from `chart`); the interaction rules live in `src/chart/interaction.ts`.
  - `BarChart`, the two forms the products still drew by hand (D16-21; SHC-090 to SHC-093), each with the whole of Tier A and no change to a call site that does not use them:
    - Floating bars: `BarDatum.span` gives the bar's two ends on the value axis (a waterfall of layers, a bridge of signed steps). `value` stays the number the bar states; the readout and the table add the ends ("from a to b", From and To columns); a span of zero length is a dot as thick as a bar; ends in any order draw the same bar; a span outside `axis.range` is cut to it; with a span `axis.range` is the axis as given and may exclude zero.
    - Grouped bars: `BarDatum.group` puts consecutive data in one band (side by side when vertical, one under another when horizontal) with the group label printed once, `BarChartProps.legend` draws what each tone means, the readout reads "group, label: value", the table gains a Group column, and the keyboard, zoom, pan and brush go group by group.
  - `UPlotChart`: the labels of x marks and y marks share one set of placed boxes (SHC-094, SHC-095): no x label lies over a y label or another x label (the Contraste U16-R2 forms V04-2 and V16-3), a label that fits no row is cut with an ellipsis and kept whole in the plot's title, the readout and a new table of marks. The host declares `data-mark-overlaps`, `data-mark-boxes` and `data-mark-cut`; `drawMarks` and `drawYMarks` take an optional `boxes` array and `drawMarks` returns the labels it cut.
  - Gate G20 fails a chart whose `data-mark-overlaps` is above 0, and drives the floating and the grouped bars (the walk reaches every bar and reads its ends and its group; the table has From, To and Group; a declared legend is visible); five plants prove it (SHC-096).
- The re-review of 0.19.0: `BarDatum.format` (optional `FormatOptions`): the format of one bar's value, readout, ends and table cells, over `axis.format` (SHC-097).
- `placeYLabel` in the chart's interaction rules; `drawYMarks` returns the labels it cut or could not write.
- The gate's legit page `legit-bar-adoption` (the forms CAOS_Contraste adopted).

### Fixed

- `BarChart`: a value axis of counts ticked at fractions and rounded them ("0, 1, 1, 2, 2"): it now ticks at whole numbers, and an axis of fixed decimals at multiples of their unit (SHC-078); it declares `data-ticks-repeat` and the gate fails a repeated label under G6, as for `UPlotChart` (SHC-079).
- The review of 0.19.0 (Opus, 2026-10-22), fixed before the release (SHC-065 to SHC-089):
  - The brush works on every chart form: a parity plot, a chart with an overlay series and one with `x.range` ignored it, because uPlot's own `setScale` turned a fixed range back into the fixed one. The selection is applied through the zoom operations, ordered, inside the full range and not below the least span; the bars and the lines share one 5 px drag threshold.
  - A vertical `BarChart` narrower than its value column draws no negative width and logs no error (it drew `rect` widths of -0.8 at 70 px); at 0 px it draws nothing.
  - Zoomed to its least span, no axis repeats a tick label: an axis of significant digits (depth 1000 to 1490 m read "1,000" ten times) cannot be zoomed below the span its labels can tell apart (`leastLabelSpan`).
  - On `x.time` the data table, the summary and the keyboard readout print dates in the page language, not epoch seconds.
  - A wheel that cannot change the range (a wheel out at the full range, a wheel in at the least span) reaches the page, so a focused chart no longer stops the page from scrolling past it; a focused chart shows a 2 px ring. Ctrl or Meta with the wheel zooms a chart only while it holds the focus; over any other chart it stays the browser's page zoom.
  - `zoomOff` of any text, an empty reason in one language included, sets `data-zoom-off`, and G20 fails an empty or short reason (it passed silently before).
  - New data is drawn even when it differs from the data on show only by a swap of two values or by a change too small for a sum (the fingerprint is replaced by an element-wise `sameData`).
  - The reset control is at least 24 by 24 px; the drawing of a `BarChart` is `role="presentation"` beside the named group (its name was said twice); the plot is described by its summary only and linked to its table by `aria-details`, so a screen reader no longer reads up to 1000 rows on every focus.
- The re-review of 0.19.0 (Opus, 2026-10-22) and the CAOS_Contraste adoption of the bar forms (U16-F8), fixed before the release (SHC-090 to SHC-098):
  - A dot total at an end of `axis.range` ran past the plot: its value label was cut and the dot covered its category label. With a dot the value axis is inset by its radius at both ends (MJ1).
  - A plain bar beside floating bars, on an axis that excludes zero, was drawn from zero across the category labels: it is cut to the axis (MJ2), and it reads its two ends as the table writes them, so G20 passes a chart that mixes the two (F8-2).
  - A floating or grouped bar that takes a choice (`onSelect`) failed G5: the middle of its box was empty drawing. It is now a target over its whole slot (`rect[data-bar-hit]`) (F8-1).
  - G20's scripted brush dragged a fixed share of the drawing, which on a short horizontal chart of three or four bars spanned every category, so it reported a working brush as dead: it drags between the bars (F8-3). The chart's brush was right.
  - Reference-line labels close together overlapped (they were clamped at the left edge): a y label is placed against the shared boxes, on rows near its line, and cut with an ellipsis when no place clears (`placeYLabel`); G20 names each overlapping pair with its kind, x or y (m1). An x mark with an empty label no longer takes a row.
  - The shell's test of V04-2 drew the same pixels before and after the mark labels of 0.19.0; it now draws Contraste's C04 chart and measures the ink (m2).
  - Grouped members were told apart by colour alone: each is named on the drawing when its slot has room (m4). The summary of a floating chart compared a step with a total: it states the first and the last ends (m5). A highlighted bar with a tone looked like its neighbours: it is outlined (m3).
- `.prose svg { height: auto }` collapsed KaTeX's square-root SVG to under 2 px, so every root of a documentation page vanished: `.prose .katex svg` keeps its own height (SHC-080).
- An axis title never cuts: a rotated y title longer than the plot moves above it as a horizontal line, an x title wider than the chart wraps below it, and a `BarChart` title wraps over as many lines as it needs (SHC-081, SHC-082).

### Changed

- The plot of a `UPlotChart` is now the first tab stop of the chart, before the series key (SHC-052 says so); the brush needs a 5 px drag, so a click that moves a pixel no longer zooms.
- `UPlotChart` and `BarChart` draw their Tier A markup only once the chart has a size; before that they render as in 0.18.0 (SHC-085).
- Styles: `styles.css` gains `.caos-bars-host`, `.caos-bars-foot`, `.caos-bars-readout`, `.caos-bars-brush`, `.caos-bars-cursor`, `.caos-chart-axis-title`, `.caos-chart-foot` and `.caos-chart-reset`; `reserved-classes.json` lists them.

## [0.18.000] - 2026-10-20

### Added

- `UPlotChart`: what CAOS_Fragmenta's own wrapper did and the shell's chart could not (CAOS_Fragmenta 0.09.000, BL-042). Each option is off by
  default: a chart that uses none renders and declares as in 0.17.0.
  - Named x ticks, `x.ticks: { value, label: BiText }[]`: the axis ticks exactly at those values and labels each in the page language; the
    readout names an x on a tick by its label (within 1e-9 of the x span; a value listed twice keeps its first label); the host declares
    `data-x-tick-labels` and drops it with the ticks; two ticks with one name, adjacent or not, fail G6, which names the label (SHC-047 to SHC-049, SHC-060, SHC-062).
  - `x.range: [lo, hi]`: the x scale spans at least that range, as `y.range` fixes the y scale, so an end tick's label is not cut; on a log axis a range reaching 0 is ignored alone; on a parity chart it is ignored (SHC-050, SHC-061).
  - `solo`: each entry of the key is a button (`aria-pressed`, Tab, click, Enter or Space) that dims every other series (alpha 0.12, 1 px) and a second
    press releases; the chart is redrawn, not rebuilt; the host declares `data-solo` (SHC-051 to SHC-054). The solo is held by the series key, the new `ChartSeries.id` or else its English label, not by position (SHC-059).
  - `ChartSeries.dots`: a dot at each value of a line, none at a null (SHC-055).
  - A `yMarks` entry may omit `label`: the line is drawn with no label box and nothing reserved for one; a draggable one names its handle "Reference line", numbered when several are draggable (SHC-056, SHC-058).
  - New exports `tickSplits`, `tickLabelAt`, `xScaleRange`, `namedRepeats`, `soloKey`, `soloStyle`, `SOLO_DIM_ALPHA`, `referenceLineName`, type `ChartTick`; the stylesheet gains `.caos-chart-key-button`.
  - The gate fixture has a Categories view of each option and the plants `named-ticks-repeat` and `named-ticks-far`.

## [0.17.000] - 2026-10-20

### Added

- `UPlotChart`: draggable reference lines. A `yMarks` entry takes `drag: { min, max, step? }` and the chart `onYMarkChange(index, y)`; the line carries a slider handle the reader drags or moves with the arrows, Page keys, Home and End, inside its range, and the chart is redrawn, not rebuilt, while it moves (SHC-037 to SHC-041, BL-029). New exports `clampMark`, `nudgeMark`, type `YMarkDrag`; the host declares `data-y-drag`.
- `UPlotChart`: a `points` series with an `x` of its own is drawn over the plot on its own x values, the axes taking its extent in; the host declares `data-overlay` and `data-overlay-drawn` (SHC-042 to SHC-044, BL-029). New export `overlayExtent`.
- `parityBox` (the side of the square parity box, SHC-034 and SHC-035), `decadeOnly`; the gate fixture has a Forms view of each new form (a log x axis with a draggable percentile line, measured points on their own sizes and marks apart; a log axis with a draggable limit).
- Gate: G5 fails a select, in the App or in Focus, whose selected text does not fit the room it leaves, naming the route, the state, the text and
  what was measured: for a case select with the shell's display, a name cut in its box (the real `.cs-select-text` element overflows, as a product
  stylesheet that clamps it or an overflow the wrap cannot break, or the display's own box smaller than the name) and a stale display (the shown name differs from the option the select holds); for
  any other select, a text wider than its content box less the native arrow (measured with a probe select, 0 with `appearance: none`). SHG-072,
  plants `select-cut`, `select-cut-token`, `select-cut-display`, `select-display-stale`, `select-arrow`, `select-focus-rail`, and the pages that must pass,
  `legit-select-two-lines` and `legit-select-three-lines`.
- Gate: under `--require-focus`, G18 fails a workbench route (`--workbench`) that is not among the measured routes, as 0.16.0 does for a
  surface App route, so a run cannot measure no Focus at all (SHG-073, plant `workbench-route-unwalked`).

### Changed

- `UPlotChart`: a log x axis labels decades whatever uPlot's tick filter does (`decadeOnly`, SHC-030 to SHC-033, CAOS_APP_SHELL#65): with uPlot 1.6.32 the labels are those of 0.16.0 (it already labelled only the ticks whose mantissa is 1) except a non-decade tick whose mantissa is 1, such as 0.15 on a 0.15 to 15 axis, which loses its label; the host declares the labels shown in `data-log-labels`. An axis whose range holds no power of ten keeps uPlot's labels.
- The `katex` peer range accepts 0.16 to 0.19 (`^0.16.0 || ^0.17.0 || ^0.18.0 || ^0.19.0`; it was `^0.16.0`, so a product pinning katex 0.19.0,
  its current release, failed `npm ci` with ERESOLVE, CAOS_Fragmenta 0.09.000's dependency round). The shell develops and tests on katex 0.19.0,
  which ships its own types (`@types/katex` dropped). 0.18.0 prefixed katex's internal classes; the classes the shell's stylesheet and the gate
  select (`.katex`, `.katex-display`, `.katex-mathml`) are unchanged in 0.19.0, and the build and every suite pass on it.

### Fixed

- The workbench's case select no longer cuts a case name (SHW-041, SHW-042, BL-074). Since 0.14.1 the **Focus** control shared the select's
  row and, at 1280x800, a name was cut inside the native select with no ellipsis (CAOS_Fragmenta 0.08.001: "Mina de cob"). The control now ends
  the group tab row, in the slot `Tabs` reserves (`trailing`), as a surface's does since 0.16.0, whatever the case picker (select, chips or
  none); the select takes the rail head's whole width. Measured at 390, 768 and 1280 px: the rail head, the tab row and the panel start are the
  same with and without `focus`. Focus keeps its URL, Escape, exit button and return to the same case, group and sub-view; inside Focus there
  is no control, as before. `CaseSelectorProps.accessory` stays for a product's own control and still shares the select's row.
- `CaseWorkbench` no longer drops a product's own `cases.accessory` while `focus` is on: in 0.16.0 and before, a select picker with `focus` replaced the
  accessory by the Focus control, so the accessory never showed in the App. It now shows on the select's row, and the Focus control is in the tab row.
- The case select shows real case names whole (SHW-043; the consumer trial of 0.17.0 at a584b08: CAOS_Fragmenta failed 112 states and CAOS_Contraste 413,
  all `select.cs-select[data-control="case"]`, with names of 202 to 311 px in 181 px of room, such as "Degenerate design: the negative control" at
  241 px and "Corporate PD across 1 to 5 year horizons (planned)" at 311 px; the template passed with short names). `CaseSelector` with
  `layout: 'select'` now shows the selected name whole, at any length, in a display (`.cs-select-display`, `aria-hidden`) with the native
  `select` kept in place on top of it, transparent by colour: the keyboard, the screen reader (accessible name and value) and the native list are
  unchanged. There is no line cap and no ellipsis: the name wraps to the lines it needs and a token wider than the room breaks inside
  (`overflow-wrap: anywhere`); the display is as tall as the longest name of the visible list needs at the current width, measured in the DOM
  (the display's own font, padding and content width) and re-measured when the list, the width or the fonts change, so the rail head never moves
  when the reader switches cases, and a list whose names all fit keeps one line as tall as a plain select. Same in the App rail and the Focus
  rail. The consumer trial of 8e6e254 (CAOS_Fragmenta 8 states, CAOS_Contraste 90, names of 354 and 398 px that need three lines in 182 px) is why
  there is no cap: any cap cuts the next longer name; a product that finds its rail head too tall shortens its names. The display names the case the
  native select holds (the selected case, else the first enabled visible case, as React selects it: a selected id outside the visible source lane no
  longer shows another case than the select). Under forced colours (Windows High Contrast) the native select stays transparent, so its one cut line
  is not painted over the display; the focus ring is the display's alone, on `:focus-visible`.

## [0.16.000] - 2026-10-20

### Added

- Focus mode for a `SurfacePage` App (SHF-031 to SHF-036, BL-068, ADR-0070). `SurfacePage` takes `focus?: boolean | SurfaceFocusConfig`
  (`param`, `onChange`) and each view with a stage takes `TabDef.focus?: boolean | ViewFocusConfig` (`title`, `description`, `hud`,
  `rail`). While the open view is focusable, a **Focus** button ("Focus" / "Enfocar", named "Open this view in focus mode" / "Abrir
  esta vista en modo enfoque", new `FOCUS_TEXT.enterViewLabel`) sits at the end of the tab row, in a slot beside the tab list (`Tabs`
  takes it as `trailing`), never in the head and never inside the `tablist`, with its space always reserved while the surface has `focus`
  and any view sets it: on a view with no stage it is hidden from sight, the accessibility tree and the keyboard (`visibility: hidden`,
  `aria-hidden`, `tabindex=-1`), so the tab row and the head do not move and no row is added. Measured on a headless surface, a
  title-only one, one with title and actions and one with a lede, at 390, 768 and 1280 px: the tab row's top and height and the head's
  height are the same on every view and equal to a surface without `focus`; at 390 px the tabs scroll beside the control. It opens the view in `FocusShell`
  (`landmark={false}`: one `main`), the view as the stage and its `rail` as the parameter column, the title the view's label unless
  given, the HUD per view. The URL holds `?focus=1` beside `?view=`; Escape or the exit button return to the same view and sub-view
  (the view memory `CaseWorkbench` keeps), drop the parameter and return keyboard focus to the Focus button; the page behind is
  `inert`. A link with `focus=1` for a view with no stage, an unknown view, or no view when the first has no stage opens no Focus and
  the parameter is removed. A view with no `rail` leaves the stage the whole frame (`FocusShell` `rail` may now be omitted, class
  `caos-focus-norail`) and keeps its own controls in its body. The frame carries `data-surface-focus`, `data-focus-view` and
  `data-focus-group`; the surface and the frame also carry `data-view-param`, the query parameter that holds the open view (`view`, or the
  product's `deepLinkView` name), which the gate reads. Why: a console App (CAOS_Neuraxis: Tasks, Investigations, Engine) is a `SurfacePage`, and a surface with a
  simulation could not meet ADR-0070 on the shell. Without `focus` a surface renders exactly as in 0.15.0.
- `useFocusMode(config, { enabled, initialAllowed })`, exported with `FocusMode`, `FocusModeConfig` and `FocusModeOptions`: the one
  Focus behaviour (the URL parameter, Escape, the inert page, keyboard focus in and out, the view memory) that `CaseWorkbench` and
  `SurfacePage` share; for a product with a frame of its own.
- Gate: G18 on an App that is a surface (SHG-058 to SHG-062). With `--workbench ''` the gate measures the route of the new option
  `--app-route` (default `/app`) as a surface: it opens every view of its tab row, enters Focus from each view that offers the control
  (from its last sub-view; outside the primary mode, from the last such view), and applies the failures it applies to a workbench with
  the view and sub-view in place of the case and the group: another view or sub-view in Focus or after the return, a URL in Focus that
  does not hold `?focus=1` and the view, a `?focus` left in the URL after the return, a page or a rail that scrolls, a tab row that
  wraps, a stage under half the viewport, a stage control under the Focus chrome, a Focus control inside the frame, an exit control that
  does not work, Tab leaving the frame, a `main` inside a `main`, and a Focus control that does not open Focus. With
  `--require-focus` a surface none of whose views offers the control fails with "the surface App (/console) offers no Focus control
  ([data-focus-enter]) on any of its 3 view(s)". The fixture gains the route `/console` (a surface with a view with no stage, a view with a
  rail, a HUD and sub-views, and a view with no rail), a clean run of it at 390 and 1280 px in both languages and themes, and sixteen
  plants `surface-focus-*`. The gate also fails (SHG-063 to SHG-066) a surface whose tab row or head moves between views, an Escape that
  does not return (each focusable view is left both by the exit button and by Escape in the primary mode), a Focus URL that drops the
  view parameter whatever its name, and, under `--require-focus` with `--workbench ''`, an App route that is not among the measured
  routes. The fixture gains a headless surface that holds its view in `?mode=` (the shape of CAOS_Neuraxis), which passes.
- `--spa-fallback` for `caos-shell-gate --serve` (SHG-067): the server answers as nginx does for a single-page app on a VPS
  (`try_files $uri $uri/ /index.html`): an extensionless path that matches no file gets `index.html` with 200; a path with an extension
  that matches no file stays 404, so a missing artifact still fails. Default off: the server still answers as GitHub Pages does. Edge
  paths are documented in `docs/07_gate.md` and tested: a directory with no index answers the app shell, a dot in a directory name
  reads as an extension (404), a missing dotfile answers the app shell (an existing file, a dotfile included, is served as it is), the query string is no part of the path.
- The Focus frame (workbench and surface) carries `data-focus-param`, the query parameter that holds Focus; G18 reads it instead of the
  literal `focus` (a product that renames it with `param` was failed falsely, and a renamed parameter left after the return passed).
  G18 also fails a surface with Focus that renders a head with no title, lede or actions (an empty head row), and its message for a
  tab row or head that moves between views no longer blames the Focus control. It also fails a tab row taller than its tabs need
  (a taller Focus control in the slot adds height on every view; plant `surface-tall-control`).

### Changed

- `CaseWorkbench` keeps its Focus behaviour in `useFocusMode`, no longer in its own state and effects. Its DOM, its URL behaviour and
  its tests and plants are unchanged. `FocusShell`'s `rail` prop is optional (a rail is still rendered when one is given).
  `window.__caosGate.focusFacts()` reads a surface App's instrument as well as a workbench's, preferring the workbench, then the Focus
  frame, then the surface, by explicit order.
- `FocusShell`: `rail={null}` (or no `rail`) now renders no rail column and the frame is one column (class `caos-focus-norail`); before
  it rendered an empty rail column. A direct consumer of `FocusShell` that passed `rail={null}` gets a frame whose stage is the whole
  width; pass an empty element to keep the column. `CaseWorkbench` always passes a rail and is unchanged.
- `SurfacePage` with `actions={null}` renders no actions element and, with no title or lede, no head (before, a null `actions` rendered an
  empty head row; an `undefined` one was already ignored).

### Fixed

- A language switch inside Focus no longer loses the reader's sub-view on the return (SHW-040). The view memory keyed a tab row on its
  localized `ariaLabel`, so the key changed with the language; it now keys on the row's kind, its place and its ids. The place is the
  path of the open panels above the row (`PanelPathContext`, provided by `Tabs` and `SubTabs` around their open panel and by the Focus
  frames), so two sub-view rows with the same ids in different groups or views keep separate selections, and a row honours its own
  `initial` (keying on the ids alone would have merged them). This is a defect of Focus on a workbench since 0.14.0, not of the
  surface; it is fixed for both.
- The DOI of a reference is printed inside `translate="no"` (SHD-086), in the end-of-page references and in the reference list, so G11
  (Spanish numbers) no longer reads the dotted number of an identifier such as `doi:10.1523/ENEURO.0159-20.2020` as a decimal point on a
  Spanish page. A plain number with a decimal point in a Spanish paragraph still fails G11.
- The bibliographic text of a reference (the citation: title, venue, edition or version, publisher) is printed inside `translate="no"` in
  the end-of-page references block and the reference list (SHD-087): it is the source's own and is never translated, so G11 no longer
  reads `Version 3.4` in a NIST title as a Spanish decimal (about 300 false failures on CAOS_Aerovia's documentation pages). The block
  heading and the `link` label stay translatable; the DOI handling above is unchanged. A plain `3.4` in a Spanish paragraph of the same
  page still fails G11 (plant `decimal-point-plain-34`). The citation text also leaves G19 (values whole), which skips `translate="no"`
  as it does G11; a value in a bibliographic title is not measured either.
- A `CaseWorkbench`, or a `SurfacePage`, placed inside a `Tabs` panel keeps the reader's sub-view entering and leaving Focus: the Focus
  frames provide the inherited panel path plus the open id (`PanelPathContext`), not an absolute one (found in the re-review before
  the release; no current consumer nests them).

### Migration

- A product whose App is a `SurfacePage` and that has a simulation or a dynamic scenario (ADR-0070): set `focus` on the `SurfacePage`
  and `focus` on each view with a stage (a simulation, a drawing, a live run; not a list or a form); move that view's controls into its
  `focus.rail` (they stay in its body when it has no rail; the view's content renders in both places, so the product shows the control
  in the body only outside Focus, as the fixture's engine view does); the control sits on the tab row, so the head needs no title or
  actions; then run the gate with `--workbench '' --require-focus` (and `--app-route` when the App route is not `/app`). A
  surface App with no simulation changes nothing; a product whose App is a `CaseWorkbench` changes nothing.

## [0.15.000] - 2026-10-15

### Added

- Gate check G19, values whole (SHG-057, BL-066). In every measured state, a short value written in the page's text must sit on
  one line. A value is a run of characters without breaking whitespace in one text node (U+00A0 and U+202F do not end it), 2 to 16
  characters long once the sentence's own punctuation is stripped from its ends, with a digit, at most 4 letters and no other
  character than digits, signs, separators, currency signs and `% ‰ × °`: `35%`, `0,96`, `US$1.2bn`, `2026-10-15`, `-3,2pp`,
  `ADR-0071`. The probe `window.__caosGate.brokenValues()` cuts each value into segments right after a hyphen, a dash or a slash,
  reads each segment's `Range` and counts the groups of its client rects by top; a segment on more than one line fails the value as `"35%" breaks across 3 lines (<element>)`, also when it is longer than its container,
  and runs in every route, size, theme and language, in the wide-font pass and in Focus mode. Why: shell 0.14.2 fixed a share that
  broke into "3", "5", "%" at 390px on every product's executive view, and none of G5 to G10 saw it, because the pieces are neither
  clipped nor outside their box. Not read: a value split across elements (`<b>35</b>%`), SVG text (G10), canvas text, `code`, `pre`,
  `kbd`, `samp`, KaTeX, `translate="no"` and `aria-hidden` content; `12 %` with a regular space is two runs and may wrap. The
  self-test plant `value-broken` reproduces the pre-0.14.2 row (a shrinking flex value with `overflow-wrap: anywhere`), the plant
  `value-broken-range` cuts `599-653` inside `653`, and the clean fixture passes in every state.
- Adopting 0.15.0: a product may meet new G19 failures it did not have under 0.14.x. Each names the value and the element: a number,
  percentage, amount or unit that a narrow container, a flex row that lets the value shrink, or `overflow-wrap: anywhere` on a
  parent cuts into pieces. Give the value `white-space: nowrap` (and `flex: none` in a flex row), or write it with U+00A0 between
  the number and its unit where the unit may wrap away. A break right after a hyphen, a dash or a slash is a normal
  line break and passes (the fixture's citation pages `599-653` break at the hyphen at 390px in Spanish and pass); only a break inside
  a segment between those places fails. No shell component or stylesheet changed in this release.

### Fixed

- `e2e/animated-illustration.test.ts` waits (at most 3 s) for the paused final frame of the SMIL illustration before it measures
  the bar: the shell pauses SMIL at its last frame in an effect and the frame is sampled later, and a slow CI runner read the bar
  at its first frame (80px of 640px). Test only; the component is unchanged.

## [0.14.003] - 2026-10-15

### Fixed

- Focus mode: the stage label no longer covers the stage's controls. On Contraste's C10 at 1280px the title ("Portfolio credit
  capital: ASRF, Vasicek fit, copula MC") wrapped to two lines and the label sat over the open group's sub-tab row, because the
  stage cleared the label by a fixed 4.6rem (6.6rem under 900px). `FocusShell` now measures its overlay chrome (the label, the HUD
  tiles, the actions; a layout effect, one `ResizeObserver`, the `resize` event, values written only when they change) and sets
  three lengths on `.caos-focus-stage`: `--caos-focus-clear-top`, `--caos-focus-clear-bottom` and `--caos-focus-label-bottom`.
  The `CaseWorkbench` focus stage pads by them (4.6rem and 6.6rem remain the fallbacks before the first measurement and in a
  non-browser render), the desktop HUD starts under the measured label instead of at a fixed 104px, and under 900px the stage clears
  a bottom HUD. A product that renders its own instrument in `FocusShell` can use the same properties. No prop changes (SHW-038).
- Focus mode: the Focus control no longer shows inside Focus. Since 0.14.1 the rail inside the focus frame carried the Focus button
  beside the case select, a control that opens the mode the reader is already in. The focus frame's rail head is now the case
  picker and the variant bar without it, in every layout; a product's own `cases.accessory` still shows, and the App's rail head is
  unchanged (SHW-037).
- Gate G18 now fails both: a stage control under the Focus chrome (the stage label, the HUD or the Focus actions) and a Focus
  control inside the Focus frame (SHG-056). The self-test plants `focus-chrome-covers` and `focus-enter-inside` prove it, and the
  clean fixture now has a Focus title that wraps at 1280px, so every clean run walks the wrapping path.
- The repository's CI base-integrity guard judged a tracked `.env` wrongly both ways: a real `.env` passed whenever a root
  `.env.example` was tracked, and a tree whose only example file is nested failed. The step now reads `git ls-files` once and
  tests it on here-strings (`git ls-files | grep -q` also fails at random under pipefail, as the products' CI found); any `.env`
  other than an `.example` file fails. `test/ciGuards.test.ts` runs the step itself on planted trees (red on the old step).

## [0.14.002] - 2026-10-15

### Fixed

- The executive view's "Where it comes from" shares stay whole at phone width: the cause row lets its label wrap anywhere, and its
  squeezed value broke into "3", "5", "%" at 390px (seen on the template's example and on every product's executive view). The value
  no longer shrinks or wraps (`.caos-exec-cause-head > .caos-exec-value`); `e2e/executive-view.test.ts` counts the line boxes of every
  visible value at 390px in both languages (it fails without the fix).

## [0.14.001] - 2026-10-15

### Fixed

- The Focus control of `CaseWorkbench` sits on the case select's row (`CaseSelector` takes an `accessory`, rendered after the select
  in one row, the select shrinking to make room), so the rail head is no taller with it. On a row of its own it added 37px to the
  rail head, and rails with little slack scrolled 6 to 10px (ADR-0071 rule 6: Contraste's C04 and C22, 19 gate failures when it
  adopted 0.14.0). With case chips, or with no case picker, the control keeps a row of its own, as in 0.14.0. The visible word
  ("Focus" / "Enfocar") and the accessible name are unchanged (SHW-031).

## [0.14.000] - 2026-10-14

Flip cards, the card carousel, animated illustrations and Focus mode for the App (CAOS_MANAGE `plans/app-shell/0-14-0-plan.md`,
backlog BL-060 to BL-063). Additive: a product that changes nothing renders as before, except that the executive view's four
card groups now flip. The gate gains G16, G17 and G18.

### Added

- `FlipCard` (exported): a small card whose face shows its title and whose back shows its content after a click, Enter or Space,
  and back again. A real button carries `aria-expanded` and `aria-controls` on each face; keyboard focus moves to the face that
  shows; the hidden face is out of the accessibility tree and the tab order (`aria-hidden` and `inert`) while its content stays in
  the markup; Escape closes; `prefers-reduced-motion: reduce` swaps the faces without the turn; theme tokens only; the face says it
  turns (an icon and a hidden "Show details" / "Mostrar detalles"). The rule of use: SMALL cards only (a title of at most 8 words
  in English and 10 in Spanish, a back of at most 40 and 50), where the reader scans the titles and opens the ones that matter.
- `CardDeck` (exported): a list of cards plain, as flip cards (`flip`), as a row up to `carouselAbove` cards (default 4) and as a
  carousel above it: as many cards as fit (at least one), previous and next buttons, swipe on touch, arrow keys, Home and End, a
  position ("2 of 5" / "2 de 5"), no autoplay, every card reachable by keyboard, never a sideways scroll of the page or its panel;
  reduced motion removes the slide. With `FLIP_LIMITS`, `FLIP_TEXT`, `DECK_TEXT`, `perPageFor`, `deckWindow` and `deckPosition`.
- The executive view shows `pain.bearers`, `situation.roles`, `situation.state_of_the_art` and `proposal.four_cs` as flip cards
  (a row of four or fewer, a carousel of five); `context.forces`, `trends.items` and `proposal.actions` stay plain. The data
  contract (`executive.schema.json` 2.0.0) is unchanged.
- Animated illustrations: an executive illustration (or any figure) may be an SVG with CSS keyframes or SMIL inside the file, a
  gentle loop or a single play of at most ten seconds, theme tokens, labels that stay put, and a `@media (prefers-reduced-motion:
  reduce)` block that shows the static final frame. The shell pauses a SMIL animation at its last frame under reduced motion, and
  `cleanSvg` removes an animation that writes a link or an event handler. `analyseSvgAnimation` and `animationFailures` (in
  `gate/areas.mjs`) are the analysis the template's guard script reuses.
- Focus mode for the App: `CaseWorkbench` takes `focus` (`true` or `CaseFocusConfig`). A Focus button in the rail head opens the
  selected case's open group in the full viewport through `FocusShell` (the stage is the view, the rail stays), holds `?focus=1`
  beside `?case=` and `?view=`, and returns with Escape or the exit button to the same case, group and sub-view (the open sub-tab of
  each tab row is kept across the frame change). `removeQueryParam`, `FOCUS_TEXT` and `FOCUS_PARAM` are exported; `FocusShell`
  marks `data-focus-shell`, `data-rail` and `data-focus-exit`. The plan named `WorkbenchShell`; the case, group and view live in
  `CaseWorkbench`, so the control is there, and `WorkbenchShell` is unchanged. `WorkbenchLayout` exports its rail body as `RailBody`.
- The gate: G16 (flip cards and card decks: the size limits, real buttons, Enter and Space, focus, the hidden face out of the
  accessibility tree, the carousel reaching every card without a sideways scroll), G17 (animated drawings: the reduced-motion block,
  ten seconds at most, still under emulated reduced motion) and G18 (Focus mode, entered by clicking for every case and left by the
  exit control and by Escape: the same case and group, no page scroll, the rail without scroll, one tab row); `--require-focus`
  fails an App without a Focus control. 13 plants prove them. The executive-view checks read the back of a flip card and the cards
  a carousel hides, so the floors, the 4 C's and the writing limits still apply to them.

### Fixed (review of 0.14.0)

- The executive-view checks of the gate are back at their 0.13.1 strength: a flip card's back is read with the card turned, hidden 4 C's and hidden bearers' details fail ADR-0017.2 again; only a card the carousel's window hides is exempt.
- Focus mode makes the page behind it inert and no longer nests a `main` in the App's `main` (`FocusShell` takes `landmark={false}`).
- G16 checks that an opened back shows content, that a hidden face keeps no reachable control and that a carousel without controls hides no card; G17 analyses `img` SVG figures and multiplies finite iteration counts; G18 starts from the last group and sub-view, compares both, keeps Tab in the frame and refuses a nested `main`; 10 plants.
- The carousel's focus guard moves focus to the toggle of the face that shows.

### Changed

- The fixture product's executive view holds five bearers (a carousel) and an animated `pain` illustration.

## [0.13.001] - 2026-10-13

### Fixed

- `STANDARD_ROUTES` is again App, Introduction, Methodology, Implementation, Experiments, Benchmark: the App is the leftmost
  tab, always (Felipe, 2026-10-13). 0.13.0 had put the Introduction first when the landing moved to it; the landing is
  unchanged (the root and unknown paths open the Introduction's executive view through `Landing`) and no longer moves
  the tabs. A product on 0.13.0 needs no change beyond the version: its header reads the order from `STANDARD_ROUTES`.
- Every documentation route takes the full width of the page, the Introduction included (Felipe, 2026-10-13: the
  Introduction did not use the full width while Methodology, Implementation, Experiments and Benchmark did): `DocPage`
  always renders the wide document layout; its `wide` prop is kept for compatibility and changes nothing.
- The order test (`test/workbench.test.tsx`), the navigation end-to-end test (`e2e/landing.test.ts`), requirement SHF-011
  and the docs (`docs/01_structure.md`, `docs/06_executive-view.md`) state the order.

## [0.13.000] - 2026-10-13

### Changed

Every product lands on its executive view, and the view is the standard Felipe set on 2026-10-13 (CAOS_MANAGE `conventions/problem-context-first.md`): an executive frame of the industry's problem, not of the product, never tied to a client and never a pitch. A landing block (the problem's title, a key statement, two or three headline figures with linked sources) sits above five sub-tabs (the pain, the context, the current situation, the trends, the proposal with the 4 C's Choice, Context, Cost and Control), each opening with its key message line and holding its depth floor. Sources are links. The view and every lede take the full width of the document column. BREAKING: `executive.schema.json` 2.0.0 replaces the 0.12.0 fields; the App moves to `/app` (old links forward with their query string), one router edit per product.

- The executive view is redefined (schema 2.0.0, breaking): it frames the industry's problem for a decision maker, general,
  never tied to a client and never a pitch (CAOS_MANAGE `conventions/problem-context-first.md`, decided 2026-10-13). The data file
  is `title`, `key_statement`, `headline_figures` (2 or 3: heading, value, unit, source), one object per sub-tab (`pain`,
  `context`, `situation`, `trends`, `proposal`, each with its `key_message` and its supporting fields at the floors of the
  structure as minimum and maximum counts of rows), the three `illustrations` `pain`, `situation` and `proposal`, and `sources`.
  The 0.12.0 fields (`executive`, `organisation`, `initiative`, `why_now`, `vision`, `outcomes`, a top-level `four_cs`,
  `dialogue`) are gone; a product rewrites its `content/executive.json` and its three illustrations (`docs/06_executive-view.md`
  has the fields, the floors and the writing limits).
- The view shows a landing block (the title, the key statement, the headline figures) above five sub-tabs titled "The pain",
  "The context", "The current situation", "The trends", "The proposal" (Spanish "El problema", "El contexto", "La situación
  actual", "Las tendencias", "La propuesta"), each opening with its key message line, then the numbered linked sources and two
  onward links ("How the work explores this problem", "Open the App"). The sections come from one definition,
  `EXEC_SECTION_DEFS` in `executive.ts`. No rubric label and no rubric question is printed; the gate fails a view that prints one.
- The 4 C's are required in the proposal: `FOUR_CS` holds Choice, Context, Cost and Control with Felipe's definitions in English
  and Spanish (2026-10-13), `proposal.four_cs` has exactly those four rows in that order, each with `applies` (what the C means
  for the proposal). The pending state of section 3 is gone.
- Sources are links: each `sources` entry is `{ id, title, url, note? }` with an https `url`; every figure and every claim of the
  state of the art and of the trends cites one by id, every source is cited, and the notes number in the order of first use. The
  validator and the gate fail a source without a url, with a non-https url, over the writing limits, or citing a file name or
  number in place of the link (`file 7`, `archivo 7`, a `.pdf` name, "Published on").
- Extra rules of the validator, mirrored by the gate on the rendered page: the causes' weights add to at most 100; each action's
  owner is a role of the current situation; a paragraph has at least 25 words; one sentence for the key messages, captions,
  actions and checks, two for the key statement.
- General, never a client, never a pitch: the validator and the gate fail promotional or client-bound wording ("our client",
  "nuestro cliente", "contact us", "contáctenos", "buy", "comprar", "price", "precio", "offer", "oferta" and their plurals, whole
  words, either case) in any text field; one gate plant per word.
- Gate: it gathers the facts of every sub-tab it visits (both languages) and checks the landing block, the five sub-tabs, the key
  message lines, every floor on the rendered rows, the 4 C's, the sources, the onward links, the rubric text, the full width and the
  illustrations; about fifty executive plants. The `G5: shrunk-tabs` plant is repaired (below).
- Full width: the lede of every `DocPage` takes the full width of the document column (the 70ch measure on `.lede` is gone) and the
  executive view takes the full width of the column too (an illustration may stay centred inside its figure). A browser test
  measures both at 1280 and 1600 px; the gate fails a lede or an executive block narrower than the column (plants `lede-narrow`,
  `exec-narrow`). In the shell's own browser harness only the lede was narrow; a narrower Introduction in a product comes from the
  product's own CSS or a non-prose wrapper.
- Landing (breaking for the router of a product): every product lands on the Introduction with its executive view open. New
  exports `Landing`, `LANDING_ROUTE` and `APP_ROUTE`; `STANDARD_ROUTES` is now Introduction (`/introduction`), App (`/app`),
  Methodology, Implementation, Experiments, Benchmark. A product changes its router once: `/` and `*` render `<Landing />`, `/app`
  renders the App, `fixedRoutes` names `/app`, a static site materialises `app/index.html` (`docs/06_executive-view.md`, The
  landing). An old App link such as `/?case=B2#x` is forwarded to `/app?case=B2#x`. The gate default `--workbench` is `/app`,
  checks that the root opens the Introduction on its executive view and that an old App link keeps its query string and hash
  (plant `landing-app`); its static server keeps the query string through its trailing-slash redirect.
- The gate plant `G5: shrunk-tabs` failed on develop and on the 0.12.0 release commit in the current Chromium (153.0.8010.12): the
  plant shrinks the tab row with a flex rule, which that Chromium absorbs without overflowing the tabs, so the gate's cut measure
  read zero. The plant now also caps the row's height below its tabs, which reproduces the cut that known shell defect 16 describes;
  the gate's measure is unchanged.
- The executive view's source notes wrap a long word explicitly (`overflow-wrap: anywhere`, as its facts and why-now
  line already do; BL-053). A long URL in a note was reported to widen a 390 px page by CAOS_Contraste BL-070; the
  overflow was not reproduced in the shell's browser test or in Contraste's build, and the rule makes the wrap explicit
  either way.
- The executive-view browser test renders the view as products do (a `DocPage` with the two `Tabs` of an
  Introduction) and adds a long-URL note case at 390 px.

## [0.12.000] - 2026-10-12

### Changed

The executive view of every CAOS app is one standard rendered by the shell (CAOS_MANAGE `conventions/problem-context-first.md`): the four sections of Felipe's executive-pitch rubric, verbatim, from one validated data file, with three authored illustrations of the initiative, the problem and the proposed solution.

- `ExecutiveView` and `executive.schema.json` 1.0.0: the executive view of every Introduction is now one component fed by the
  product's `content/executive.json` (four sections with Felipe's rubric titles and questions, three inline illustrations,
  numbered source notes). It takes no children; invalid data renders an error state listing each field path. Exports:
  `ExecutiveView`, `validateExecutive`, `FOUR_CS`, `EXECUTIVE_SCHEMA_VERSION`. `FOUR_CS` is empty until Felipe names the 4 C's;
  section 3 shows its declared pending state meanwhile.
- BREAKING for products: the Introduction areas `initiative`, `outcomes`, `positioning` and `credibility` are removed from
  `DOC_AREAS` and from the gate's table; a section declaring one fails as an unknown area. The executive view cannot be waived.
- Gate: a new executive-view check on `/introduction` (the view is the shell's `ExecutiveView`, first and default, its data
  valid in the page, the writing limits on the rendered text in both languages, nothing placed beside it, readable fields,
  one source note per figure, and for each illustration: place, caption, inline, loaded, theme tokens only, no `data-chart`,
  labels inside the viewBox and at least 9 px). Self-test plants added (`exec-*`); the plants of the removed areas are replaced.
- Styles: `.caos-exec*` classes for the view; `reserved-classes.json` regenerated.
- Docs: `docs/06_executive-view.md`; requirement rows SHD-034 to SHD-047.
- Package: `executive.schema.json` is published (`files`) and exported as `@fasl-work/caos-app-shell/executive.schema.json`.

## [0.11.002] - 2026-10-12

### Fixed

Found by CAOS_Contraste 0.07.000 on the release gate of shell 0.11.1 (G6 at 138 px, Spanish, 1280x800, wide font):

- The filling card's stage floor now holds on the stage itself: at 1280 px and wider the body of a `PlotCard fill` (the
  box the gate measures) keeps at least `--caos-stage-floor` (140 px), so the card grows when its header or its note
  wraps and the containing panel scrolls. 0.11.1 derived a card height from a fixed chrome, which a header wrapping to
  a third line defeated (a 400 px column with a note left 106 px). The browser test now covers cards without a note and
  the narrow column of a three-view row.

## [0.11.001] - 2026-10-12

### Fixed

Found by CAOS_Contraste 0.07.000, whose CI web baseline (correctly) refused the product rule it had needed:

- A filling `PlotCard` keeps a minimum height of its own at 1280 px and wider, derived from its layout (the header, the padding and the note's 35% cap), so its drawing keeps the gate's stage floor (140 px) when filling cards share a short column, in every language and in the wide font. Products no longer restyle `.caos-plot.fill` to pass G6. Below 1280 px nothing changes. The gate fixture's Fit tab stacks two filling cards in one column.

Adoption: a product drops any rule of its own that gave `.caos-plot.fill` a minimum height (CAOS_Contraste's
`@media (min-width: 1280px) { .caos-plot.fill { min-height: 23rem; } }`).

## [0.11.000] - 2026-10-12

### Added

The shell's first software design document (ADR-0075) and the gate that holds it to its tests (#100):

- `docs/design/SDD.md`: the problem and non-goals, the dimensioning of `src/` measured by a script (45 modules,
  4,251 lines), technology and versions, the public contracts (entries, stylesheets, reserved classes, the `data-*`
  attributes the gate reads, the gate CLI), the components by area, how each component behaves without data, with
  partial data, in error and while loading, verification, versions and adoption, risks, ADR fit.
- `docs/design/features/<area>/requirements.md`: nine areas, 188 EARS requirements at release, each naming the test or gate
  plant that verifies it; every test file and every plant is cited.
- `scripts/check_sdd.py` (`npm run check:sdd`, a step of the `guards` job): the ten sections in order, unique
  `SH[DFWCKNTAG]-NNN` ids, SHALL in every statement, and every gate reference resolved to a test defined in the named
  file (comments stripped) or to a plant id in `test/gate-selftest.mjs`; its own tests run in CI too; after an adversarial review it rejects names inside strings, comments or another test's body, skipped and todo tests, `describe` blocks, plain paths, paths outside the repository, malformed rows and stray ids, planned or superseded areas without a reviewed `.status-allow` entry, and SDD headings inside fences or comments.
- CONTRIBUTING.md and docs/08_releasing.md: a change starts with its requirement row, then a failing test that names
  it, then the code.

The required content of the documentation pages, declared by the page and measured by the gate (ADR-0017 section 2.1;
the core of every product is its tailoring to a real problem, so the Introduction opens for a decision maker):

- The Introduction has two views: `executive` first (areas `initiative`, `outcomes`, `positioning`, `credibility`,
  in business language, no equation, every value claim a number with its unit and source) and `technical` (`problem`,
  `principles`, `math` with a symbol glossary, `pipeline`, `honesty`). The executive view cannot be waived.
- Methodology, Implementation, Experiments and Benchmark each have their named areas and floors (the tables in
  `docs/04_views.md`, from one table, `gate/areas.mjs`).
- A section declares what it covers: `<DocSection area="...">` (and `kind="classical" | "learned"` for a method).
  New components: `Stat` (a value, its unit, its source), `Question` (a business question and its answer) and
  `Glossary`. `DocPage` takes `floorWaivers`: a floor a page cannot meet is declared with its reason, listed in the
  gate report, and reviewed with the pull request that adds it.
- The gate fails (`ADR-0017.2`) a page that lacks a required area, or whose area lacks its required content, in either
  language, counting only what a reader can see where the glyphs are painted. The executive view must be the view the
  page opens on; no Introduction content sits outside the two views; a tab list inside a section belongs to that
  section and is judged across every state; a Methodology method cites references; the Benchmark's live panel needs a
  registered control. The language of a page stays a reviewer's duty.

Adoption: a product on 0.11.0 fails the gate until its five documentation pages declare their areas and its
Introduction carries the executive view. Write the executive brief first, in the product's design document
(CAOS_MANAGE `conventions/problem-context-first.md`; the template's `docs/guides/06_executive-brief.md` and
`07_documentation-pages.md`), then transcribe it to the page.

Contract-first products declare missing data instead of drawing an empty chart (ADR-0080; #99):

- The gate accepts an instrument that draws nothing and shows a `data-state="unavailable"` note a reader can see and
  read (its glyphs painted inside the instrument at a legible size, not clipped, not transparent, at least 12 letters or digits in two words). An invisible, clipped or
  empty note, a reason of punctuation, or any drawing element rendered beside the note fails G6, each with its own
  message. The gate checks that a reason exists, not that it is true.

The gate self-test grows from 37 to 98 plants, one per check and per trap, with legitimate pages that must pass (a method with its own view tabs, outcomes as a list). Two adversarial reviews tried to break these checks; every case they found is a plant.

`yMarks` for reference levels (#94):

- A tone per line (`warn`, `bad`, `good`, `neutral`), and a y range that takes every line in, so a level outside the
  data stays in view.

### Changed

Documentation pages (#96, found on CAOS_Contraste's Methodology):

- Text blocks of `.prose` take the full width of the document column; captions keep their measure and stay centred.
- References are one block at the end of the scope that shows them: the open tab or sub-tab panel, otherwise the end
  of the `DocPage` (`section.caos-doc-references`, each citation once, in the order of first appearance). `DocSection`
  registers its `refs` with the nearest scope instead of rendering a `Refs` row; `ReferenceList` is superseded.
- The gate's ADR-0017.4 fails a bibliography outside the end-of-page block, a references block that is not last, and
  sections that cite references the page never lists (plants `refs-mid`, `refs-missing`).

A filling card (#95):

- A `PlotCard fill` note keeps at most 35% of the card and scrolls beyond it.
- The gate fails a drawing under `--stage-floor` (140 px by default) at 1280 px and above (G6, plant `stage-floor`).

### Fixed

- Known shell defect 35: a knob's range input kept the user agent's side margins, so at phone widths it ran past a
  clipping card (#91). Products drop their `margin-inline: 0` override.
- The end-of-page references tests drive Chromium and now run with the browser suite (`e2e/`); develop CI had failed
  since #97 because the unit job installs no browser.

## [0.10.000] - 2026-10-08

### Added

What CAOS_Fragmenta's parity plot still drew on a canvas of its own (CAOS_APP_SHELL#84; CAOS_MANAGE `plans/app-shell`
BL-029): with these a product draws predicted against measured, its null model and the case the reader picked on
`UPlotChart`.

- `yMarks`: horizontal reference lines, each labelled at its right end above the line, inside the plot, haloed
  (`drawYMarks`; the host declares `data-y-marks`).
- `ChartSeries.size`: the marker diameter of a `points` series (9 px by default), so the selected case can sit in a
  larger series of its own colour.
- On a chart whose series are all `points`, the cursor, the readout, `onCursor` and `onPick` take the point nearest the
  pointer in the plane (`nearestPoint`); uPlot alone takes the nearest in x, which on a scatter named a point far above
  or below the pointer. The readout names only the series that have the point.
- `readout(index)`: the caller's text for the point under the cursor, in place of the list of values (a scatter
  names its case: the blast, its site, its error); `hint`: the readout at rest.
- A parity plot's range takes in its reference lines, so a null model's level is always in view; its two axes tick
  at one step (uPlot spaces x and y ticks differently, so one range read 25, 30, 35 across and 24, 26, 28 up); filling
  a box taller than it is wide, it is centred down as well as across.
- Every chart declares how many ticks each axis labels (`data-ticks-x`, `data-ticks-y`).
- `/chart` exports `drawYMarks` and `nearestPoint`.
- The gate fixture's parity plot carries a reference line and a selected point; `e2e/parity.test.ts` hovers and
  clicks beside a point whose neighbour in x lies far below it, and reads the reference line off the canvas (it fails
  with the nearest-in-x cursor).

### Fixed

- The lock file still said 0.9.3 after 0.9.4; it follows `package.json` again.

## [0.09.004] - 2026-10-08

### Fixed

Found by CAOS_Contraste's case C04 and the 0.9.3 gate on its build:

- Known shell defect 32: a value on the scientific boundary was written in scientific notation when it was a percent.
  `formatNumber` writes a magnitude below 1e-4 as `1E-5`, and a percent is the value times 100; 1e-6 times 100 is
  9.999999999999999e-5 in binary floating point, so a log axis of PDs in percent labelled its 1e-6 tick `1E-4 %`
  between `0.01 %` and `1 %` (CAOS_Contraste C04, Fitch's generators; #81), and `formatTicks` turned a whole axis
  scientific for the same tick. The boundary is now compared with a relative tolerance of 1e-12: `0.0001 %`; a value
  truly below it (9.99e-5) stays `9.99E-5`. `test/base09.test.tsx` holds both, the percent, the plain value and the
  ticks, in English and Spanish.
- Known shell defect 33 (#85): the hover rule `.chip:hover:not(:disabled)` outranked `.chip.on`, so the active chip
  under the pointer, the one a reader has just clicked, wrote its label in the text colour on the accent: 3.04:1 in
  the light theme and 1.64:1 in the dark, under G13's 4.5:1 (every rail section the gate clicks on Contraste). The
  case selector's `.cs-chip` lost its accent the same way. The hover rules now leave the active chip alone;
  `e2e/chips.test.ts` hovers the active chip, an inactive one and the chosen case's chip in Chromium in both themes.

On adoption: nothing to change; a tick or a cell at exactly 0.0001 % reads in fixed notation, and an active chip keeps
its colours under the pointer.

## [0.09.003] - 2026-10-08

### Fixed

- A `Knob` in the rail drew its value under its label: the rail's rule for a labelled control
  (`.caos-wb-rail label`, a column) outranked `.caos-knob-head` (a row, the value at the right), so every knob in
  every rail took one more line than it is designed to, since 0.7.0 (CAOS_APP_SHELL#77). Found by the 0.9.1 gate on
  CAOS_Fragmenta, its one failure left of 890 states: at 1280x800 in Spanish with the wide font, a rail of eight design
  variants and three knobs held 710 px in 686 (ADR-0071 rule 6). The rail's rule now leaves the knob head alone; a
  labelled select in the rail still stacks its text above it. `e2e/rail.test.ts` measures both in Chromium.

On adoption: a product's rail gains about 25 px per knob; nothing to remove.

## [0.09.002] - 2026-10-07

### Fixed

Found by CAOS_Contraste's case C04 on 0.8.x to 0.9.1:

- Known shell defect 31 (#71): a `UPlotChart` log axis whose values reached below about 1e-22 was never drawn. uPlot
  ticks a log axis at 1 to 9 times every power of ten from a precision table that ends there, and below it threw
  "Invalid array length" after stalling the page for several seconds (C04's time-homogeneity p-values of 1e-124 on
  thousands of ratings). Below `LOG_TABLE_FLOOR` (1e-22) a log axis, x or y, now ticks at powers of ten, at most eight
  (`logDecades`), and keeps every label; above it uPlot's own ticks are unchanged. `e2e/charts.test.ts` draws p-values
  down to 1e-124 and 1e-300 on a log y axis and on a log x axis in Chromium with no page error (without the fix every
  case below the floor fails), and reads a year without a group separator in the cursor readout (defect 30). On
  adoption: a product that floored p-values only to keep a chart alive may draw them as they are; a floor for reading
  stays the product's choice.

## [0.09.001] - 2026-10-07

### Fixed

Found by the 0.9.0 gate on CAOS_Fragmenta (2,860 failures in 889 states, most of them the gate's own):

- G10 judged a drawing against every ancestor that hides its overflow, the contained `.app-shell` included, which is as
  high as the viewport: every documentation figure below the fold read "lies outside the drawing" (2,470 of the
  failures). A drawing is now judged against the containers between it and its scroll container; what lies beyond the
  scroll container is a matter of scroll position, not a cut.
- G13 read SVG text against the page behind the drawing, so a label in the page colour on a bar measured 1.06:1. It now
  takes the background from the last filled shape painted under the text's centre, composited over the page.
- The light `good` (`#197c36`) and `magenta` (`#b93785`) cleared 4.5:1 on every surface but not on the `accent-soft`
  highlight (4.46 and 4.44): a selected row of a table carries its tone text there (Fragmenta's comparison table). The
  test of the palette now counts the highlight as a ground.
- G13's message named an SVG text's CSS colour instead of the fill it is painted with, so a light label on a red bar
  was reported as dark text; the measure was right, the message misled.

The gate fixture carries each case in its clean run: a figure after five documentation sections, values in the page
colour on the checkpoint bars, a highlighted row with good-tone text. The 0.9.0 gate fails that fixture (G10 2, G13 8);
0.9.1 passes it.

## [0.09.000] - 2026-10-07

### Added

What CAOS_Fragmenta still carried after 0.8.1 (CAOS_APP_SHELL#65; CAOS_MANAGE `plans/app-shell` BL-027, BL-028): with
these a product draws its size distributions, its parity plots and a weighted views row on the shell.

- `ViewsRow`: views side by side, each in a column the shell owns (a filling card keeps its height chain), the row
  split by `shares` (`[3, 2]`); stacked below 900 px. A product removes its own column wrapper (Fragmenta's
  `.fr-viewcol`).
- `UPlotChart`: `x.log`, a log x axis that spans the data (uPlot rounds out to the next decade) and leaves the ticks it
  does not label blank; `parity`, predicted against observed on one shared range in a square box with the identity
  line, x unsorted allowed; `onPick(index)`, the point under the cursor on a click. Every index handed back is the
  caller's, also when the chart sorted an unsorted x (`sortOrder`).
- From the seventh series a repeated colour is dashed, in the plot and in the key (`seriesStyle`).
- `/chart` exports `seriesStyle`, `sortOrder` and `parityRange`.
- The gate fixture's Validation has a "Fit" sub-tab: a `ViewsRow` of three fifths and two fifths holding a parity plot
  over an unsorted x (picking on) and a log-x curve; the clean run (G15) measures both.

### Fixed

- G11 let a number in scientific notation through: "2.7e-08" on a Spanish page writes its decimal with a point, and the
  exponent hid it from the pattern (found on CAOS_Fragmenta's Implementation page). The exponent is now part of the
  number; the `decimal-point` plant carries one.
- The gate's header-route step (every route reached by a pointer click) let a locator wait its default 30 s and
  throw, which ended the whole run (the 0.9.0 self-test, under load); a link that does not answer in time is now a G5
  failure of its route.

## [0.08.002] - 2026-10-07

### Fixed

- Known shell defect 30 (#62): `formatNumber` grouped every number, so a calendar year on an axis, in a readout or in a
  table read 2,021 (2.021 in Spanish), for every option the type allowed; `time: true` was no way out, since the
  chart's cursor readout still formatted the epoch seconds. `FormatOptions.grouping: false` drops the group separator
  on every path (fixed decimals, significant digits, the integer path), and `formatTicks` and `UPlotChart` pass the
  axis format through, so `x: { format: { decimals: 0, grouping: false } }` writes 2021 on the ticks and in the
  readout, in both languages. The default still groups. Found by CAOS_Contraste's case C04 (rating cohorts 2000 to
  2025). On adoption: a product that counted its years from a base year, or wrote them as text to avoid the
  separator, gives its year axis `grouping: false`.

## [0.08.001] - 2026-10-07

### Fixed

Found by the 0.8.0 gate on the product template's example, the first product on 0.8.0:

- `BarChart` filling its card capped its rows at 2.2 times their height, so three horizontal bars took a quarter of a
  tall card and failed the gate's stage-fill floor (G6, 13 to 29 percent against 30). The rows now share the card's
  height; a bar keeps a readable thickness (half its row, at most 40px) with its label centred on it.
- G10 judged a label against the viewport and a header stuck at its top, so on a phone a chart's first row, scrolled
  under the sticky header by the probe, read as "cut by 4px at the drawing's edge". A label is now judged against its
  drawing and the containers that cut their content (overflow hidden or clip) only; a scroll container and the
  viewport do not cut.
- G6 reported a table wider than a phone, scrolling inside its card as ADR-0071 rule 3 asks, as "extends past the
  page". A surface inside a box that scrolls sideways ends where that box ends; one cut by a box that hides its
  overflow still fails.

The gate fixture's comparison is a horizontal `BarChart` filling its card, and its "Every day" table is wider than a
phone; the clean run (G15) passes both only with these fixes.

## [0.08.000] - 2026-10-07

The base defines the structure every product builds on (#59; CAOS_MANAGE `plans/app-shell`, research in
`wip/template-archetype/base-unify-audit-2026-10-07.md`). A survey of the 89 React frontends of the line found 44 on the
shell, 43 of them restyling its classes, 15 to 19 writing the same containment for a tab App, 16 to 24 holding their
tab rows by hand, and 29 carrying their own uPlot wrapper; this release moves those into the shell. Documentation:
`docs/` (structure, tokens, navigation, views, drawings, icons and numbers, the gate, releasing).

### Added

- `SurfacePage`, the third route type beside the workbench and the document: a head (title, lede, actions), one row of
  at most six views, the open view filling the viewport under `contain` and scrolling inside it.
- The open view in the URL: `CaseWorkbench` holds its open group and `SurfacePage` its open view in `?view=`
  (`deepLinkView`); `useUrlView` for a tab row of a product's own.
- Tokens for type (`--text-*`), space (`--space-*`), radii (`--radius-*`), layout (`--measure`, `--measure-text`,
  `--header-h`, `--rail-w`, `--fade`), icons (`--icon-*`) and z-order (`--z-*`), all in `SHELL_TOKENS`; one breakpoint
  set, 480, 760 and 900 px (and the gate's 1280), exported as `BREAKPOINTS`.
- `BarChart`, a categorical chart without uPlot: margins measured from the labels, labels broken at a word and then
  shortened with their title, round ticks in one notation, values in the interface language, `highlight`, `tone`,
  `onSelect`.
- The text kit for a product's own drawings: `textWidth`, `widestLabel`, `fitLabel`, `niceTicks`, `niceStep`,
  `fontFamily` (from CAOS_Fragmenta 0.07.000).
- `formatTicks` (one notation per axis), `NBSP`, `SCIENTIFIC_BELOW`, the `notation` option of `formatNumber`, the
  type `ShellColorToken`; `/chart` exports `drawMarks`, `tickSteps` and `repeatedLabels`.
- A skip link to `main#main`, the first keyboard stop of every page.
- Icons sized by their context: lucide's `svg.lucide` in the header, tabs, sub-tabs, chips, buttons, route links,
  badges, callout titles, plot heads and the console sidebar; a product passes no size.
- Gate: G10 text in drawings (labels cut, outside the drawing or overlapping, in every declared chart, instrument SVG
  and document figure), with a wide-font pass (Verdana, else DejaVu Sans) at 390 and 1280 px; G11 a decimal point on a
  Spanish page; G12 a vertical sub-tab list that scrolls away; G13 text under WCAG AA contrast; G14 `index.html`
  beside the report, every capture by route with the failures first; options `--wide-font-sizes` and
  `--no-wide-font`. The self-test (G15) plants a defect for each: 34 plants.

### Changed

- `styles.css` is written in ordered layers (tokens, base, frame, routes, navigation, content, controls, case
  selector, workbench, frames), each class defined in one place (`.tablist` and `.subtablist` were defined twice, the
  second overriding the first); class names are unchanged.
- Every tab row (`.tablist`, `.subtablist`, the rail's section row) holds its height in any flex column, not only in
  the workbench: a product removes its own `.tablist { flex: 0 0 auto }` and `.tab { flex: 0 0 auto }`.
- Text blocks inside a document (paragraphs, list items, callouts, captions) keep a 78ch line (`--measure-text`);
  figures, tables and grids keep the width. A product removes its own `max-width: 78ch` on callouts and captions.
- The faint text colour, and in the light theme `accent-2` and `warn`, were raised to WCAG AA on every surface: the
  faint text read 3.49:1 on the dark raised surface and 4.08:1 on the light one (dark `--color-fg-faint` `#828b97`,
  light `#656d77`; light `--color-accent-2` `#0a7886`, `--color-warn` `#946300`). A unit test computes every pair.
- `reserved-classes.json` lists `components` (never restyled) and `modifiers` (`on`, `active`, `fill`, `wide`, ...,
  which a product may join to its own class); `classes` keeps both for 0.7 readers. The words read from the
  `@import` lines (`css`) are gone. The gauge legend dot is `.caos-gauge-dot`.
- The rail's section row fades its hidden end, reveals the open section and takes the arrow keys, Home and End.

### Fixed

- Known shell defect 26: `html, body { overflow-x: hidden }` computed body's vertical overflow to auto, so body was a
  scroll container that never scrolls and nothing in a scrolling document could stick to the viewport: the site header
  scrolled away on every default-mode page and on a phone. `overflow-x: clip` (with `hidden` as the fallback). Below
  900 px a contained document's page is released in both forms of its rule (the `:has()` form had kept it a scroll
  container).
- Known shell defect 24 (#55): the vertical sub-tab list is sticky; it stays in view at the end of a long section.
- Known shell defect 23 (#54): a filling `PlotCard` in a `.caos-views-row` takes an equal share; a product removes its
  wrapper column (CAOS_Fragmenta `.fr-viewcol`).
- Known shell defect 22: a percent is joined to its sign, and a unit to its value (`Knob`, `Readout`, `Gauge`, the
  chart readout), by a no-break space.
- Known shell defect 19: an axis writes all its ticks in one notation.
- Known shell defect 20 (the gate): a control whose inputs are all disabled is not moved by the reactivity check.
- `UPlotChart` marks: drawn with an explicit left alignment (uPlot left the canvas right-aligned after its y axis, so
  the template's "peak" label sat on the wrong side of its line and ran off the plot near the left edge), on the side
  of the line where they fit inside the plot, on separate rows when they would overlap, with a halo; a mark outside
  the x range is not drawn.
- `UPlotChart` y axis: measured in the font uPlot draws with at the device pixel ratio; it was too narrow on every
  high-density screen (the gate runs at ratio 1).
- The gate's truncation check normalised the letter `s` instead of whitespace (`/s+/g`); its pointer probe takes a 1x1
  hidden control (the skip link) for what it is, and scrolls a control clear of a header stuck at the top of the
  viewport; the tab walk does the same before it clicks.
- `CaseSelector` keeps the router's history state when it writes `?case=` (it replaced it with `null`).

### Adoption (ADR-0078 section 5)

Pin `0.8.0` exactly. Remove: containment CSS for a tab App (use `SurfacePage`), tab-row flex and wrap overrides, chip
styling, `max-width: 78ch` on callouts and captions, product wrappers for a views row, label-fitting code that the
text kit replaces, hand-drawn bar charts (use `BarChart`), icon `size` props. Run the gate: G10 to G13 may report what
the product carried unseen.

## [0.07.003] - 2026-10-06

### Fixed

- Known shell defect 25: the gate's pointer probe (G5) scrolled an element that fits its scroll container until its
  end showed plus an 8px margin, so an element with less slack than the margin had its start pushed out of the
  container and was reported as never brought into view, by the probe that had moved it (CAOS_Contraste's
  Methodology "Stability" sub-panel: 706.7px in a 712.2px page box at 1280x800, four false failures). The probe now
  scrolls by the smaller of the end's overflow plus the margin and the start's distance from the container's start,
  on both axes (#56). The gate fixture's Methodology gains a "Margins" tab, a focusable region a few pixels shorter
  than the page box below the fold, which the clean run (G15) passes only with the fix.

## [0.07.002] - 2026-10-05

### Fixed

- Known shell defect 21: an axis of integer values (variant numbers, grades, years) formatted with `decimals: 0` got
  uPlot's default tick steps, which include 0.5, 0.25 and 2.5, and the formatter rounded them: CAOS_Contraste's AUC
  chart of seven variants read 1, 2, 2, 3, 3, ..., 7, 7, so every point shared its label with the tick beside it, and
  a grade axis of three points read 1, 1, 1, 2, 2, 2, 2, 3, 3, 3. An axis whose format fixes its decimals now ticks
  only at multiples of the smallest difference its labels can show (scaled by 100 for a percent); a time or log axis
  keeps uPlot's own steps. `test/base07.test.tsx`.
- The gate could not see a repeated tick (the labels are drawn on a canvas). The chart host now declares
  `data-ticks-repeat`, the ticks whose label repeats the one before, and the gate fails a chart that declares any
  (G6), so an axis formatted by significant digits that still repeats is caught; the self-test plants one
  (`repeat-ticks`, G15).

## [0.07.001] - 2026-10-05

### Fixed

Five base defects, four of them found by the first measured gate run of a product built on 0.7.0 (CAOS_Contraste,
583 failures in 655 states); each has a test that fails without its fix.

- Known shell defect 14: the footer wrote a separator before the build group, whose auto margin moves it to the
  right edge, so a "·" dangled at the end of the left group on every wide screen (found on Fragmenta). The
  separator is gone; the margin separates the two groups. `test/appShellFixed.test.tsx`.
- Known shell defect 15: `formatNumber` wrote any magnitude in fixed notation, so a p-value of 1e-200 rendered as
  two hundred zeros and one table cell measured 12,790 px. A non-zero magnitude below 1e-4 is now written in
  scientific notation with the requested significant digits (`6.53E-13`, `7,05E-5` in Spanish); a fixed number of
  `decimals` stays the caller's explicit choice. `test/base07.test.tsx` (S8).
- Known shell defect 16: in the workbench the group row and the sub-tab row are scroll containers, so their automatic
  minimum height is zero, and under a panel taller than the instrument they shrank: the rows were clipped and the
  panel covered the sub-tabs. Both rows keep their height (`flex: none`) and the panel scrolls, and the gate fails a
  tab row that cuts its tabs (G5). `test/base07.test.tsx`; the gate fixture's "Every day" sub-tab and the
  `shrunk-tabs` plant (G15).
- Known shell defect 17: a chart of several series named them only in the cursor readout, so at rest a reader could
  not tell one line from another. `UPlotChart` now keys every series under the plot when there are two or more: its
  colour, a dashed swatch for a dashed series, a dot for points, and its label; the key wraps.
  `test/base07.test.tsx`.
- Known shell defect 18 (the gate): the pointer probe judged whether an element fits against the window instead of
  the scroll container it lives in, and aligned a tall element by its end, so a documentation tab panel taller than
  the page's scroll box was reported as "cannot be brought into the viewport" or "covered by" the header. The probe
  now brings a large element in by its start and points at the centre of the part that shows, inside every ancestor
  that clips. The gate fixture's "Notes" tab (taller than the scroll box, shorter than the window) passes clean.

## [0.07.000] - 2026-10-04

### Added

- The workbench primitives, so a product composes its App route instead of re-deriving it (ADR-0016 s9,
  ADR-0017 and ADR-0071 as amended 2026-10-04):
  - `WorkbenchLayout`: a sized control rail beside the instrument on the full viewport (`.page-body.wide`),
    `min-width: 0` down the tree, the instrument marked `data-instrument`; a rail given as sections shows one
    section at a time instead of scrolling (ADR-0071 rule 6).
  - `CaseWorkbench`: the variant bar, then ONE row of at most six question groups in a fixed order (the
    instrument groups, the variant comparison, the context write-up); more than six throws. The live lane is a
    property of each view, shown by its badge.
  - `VariantBar` (one scrollable row of regimes, the active regime's note and lane) and `LaneBadge` (live,
    replay, offline only).
  - `Readout`, `Gauge`, `Verdict` and `PlotCard`, with shared tones.
  - `DocPage` and `DocSection`: the documentation route skeleton; a section ends in its own `Refs`, and a
    section that cites nothing must state why (`noRefsReason`).
  - `pick` and `BiText` for bilingual strings.
- `ShellConfig.contain`: every route is the viewport; the workbench fills it and a documentation route scrolls
  inside the main container, so the document never scrolls (ADR-0071 rule 1).
- The design-system CSS for chips (`.chip`, `.chip.on`), the one-row chip strip, the workbench grid, the
  variant bar, lane badges, readouts, gauges, verdicts and plot cards. Products no longer copy it.
- `caos-shell-gate` (bin): measures a running build at three sizes, both themes and both languages (viewport
  fit, one-row tab bars, a rail without scroll, the instrument at least half of a workbench route, centred prose,
  no bibliography dump, captioned equations, sections with references, the theme applied, no console error) and
  reaches every header route by a real pointer click. `playwright` is an optional peer dependency.

- ADR rules enforced at runtime (ADR-0078, "rules live in the base"): an `Equation` without a caption, a citation
  without a DOI or URL, a duplicate citation id, a `Cite` of an unknown id, a `ReferenceList` (banned by
  ADR-0017 s4, now deprecated) and an architecture modal with fewer than five tabs are each reported with
  `console.error`; `caos-shell-gate` fails a page on any console error.
- `STANDARD_ROUTES`: the six product routes with EN/ES labels, one definition for header, router and gate.
- `THEME_BOOT_SCRIPT`: the inline pre-paint script that applies the stored theme and language before the first
  frame; `AppShell` keeps `<html lang>` in step with the language toggle (ADR-0011).
- The base requirements of the 2026-10-04 failure history (S1 to S13, S17, S18), each with a test in
  `test/base07.test.tsx`:
  - S3 `PanelBoundary`: a failing view is contained, named (`data-panel-error`) and reported; every tab panel,
    every `PlotCard` and the shell root sit inside one.
  - S4 `Tabs` and `SubTabs` are controllable (`value`, `onChange`), render only the open panel inside a boundary,
    carry `data-tab` and `data-panel`, report more than six peers, and fade their overflowing edge;
    `TabGroups` puts views under question groups when one row cannot hold them.
  - S7 to S10 the workbench state: `Provenance` (`real`, `synthetic`, `published`) beside the lane on every
    `Readout`, `PlotCard` and workbench group; `makeStateKey` and `useWorkbenchState`, so a view showing data
    for an earlier selection is overlaid as stale; `CaseWorkbench` writes `data-case`, `data-variant`,
    `data-source`, `data-state-key` and `data-replay-only` for the gate.
  - S8 `formatNumber` and `useFormat`: numbers follow the interface language (es-CL decimal comma), and an
    absent or non-finite value reads "not available" instead of `NaN`.
  - S10 `Knob` and `ChipGroup`: the instrument's controls, registered with `data-control` so the gate can check
    that each one changes the state key.
  - S11 `SHELL_TOKENS`, `resolveToken` and `useThemeTokens`: the colour tokens the shell defines, resolved to
    concrete values for canvas and WebGL; `validateArchitectureConfig` checks the modal on mount (at least five
    tabs, inline SVG strings only, only defined tokens, no hex colours, both languages).
  - S12 `UPlotChart` from the separate entry `@fasl-work/caos-app-shell/chart` (with `chart.css`): sized by its
    container, colours resolved from the theme and rebuilt on theme or language change, options compared by
    value, null-safe localised ticks, a y axis sized to its widest label, a cursor readout row instead of the
    clipped legend, and labelled marks. `uplot` is an optional peer dependency.
  - S13 `Stage` and `useStageSize`: an instrument draws only once its box has a size, declares
    `data-drawn`, `data-width` and `data-height`, and reports a stage still at zero size after 1.5 s.
  - S17 `reserved-classes.json`: every class the stylesheet styles, generated at build, for the product guard
    that forbids redefining them.
  - S18 `AppShell` reports a missing router context and names the duplicated-React cause.
  - `@fasl-work/caos-app-shell/keys`: the storage keys (`caos.theme`, `caos.lang`) for the gate and the boot
    script.

- The instrument's height chain (failure class 4): `PlotCard fill` takes the height its panel leaves, `.caos-views-row`
  sets filling views side by side, sub-tabs inside a panel pass the height down, and `UPlotChart height="fill"`
  takes its container's height; below 900 px a filling view gets a fixed readable height. Before this, a `Stage`
  inside a `PlotCard` resolved to zero height and never drew.
- `.caos-table`: tables in views and documents (tabular figures, a header that stays in view).
- `UPlotChart` series `mode: 'points'` (a scatter of cases over a curve); `.caos-pending` for a view whose data is not
  there yet (it declares `data-state="loading"`); the `BiText` type is exported.
- `caos-shell-gate` rebuilt as `gate/` (G1 to G9 of the 2026-10-04 history): subject and mode identity with the
  exported storage keys; console, page and HTTP errors; deep links with and without a trailing slash, artifacts
  answered as JSON and a missing asset answered 404, through a built-in server that answers as GitHub Pages does
  (`--serve dist`); boxes inside the viewport and the rail, containers that cut or scroll sideways, truncated text
  without its full text, every control reached by the pointer the way a reader can scroll to it; painted pixels per
  drawing stage and the drawn views covering half the viewport, measured on the screenshot; every route, tab,
  sub-tab and case at 390x844, 768x1024, 1280x800, 1600x900 and 2560x1440, both themes and both languages, waiting
  for declared state; animation frames and mutations at rest; every registered control changing the selection key,
  and the rendered case being the case asked for, by selection and by deep link.
- G15: the gate's self-test (`npm run test:gate`, a CI job): a fixture product built on this shell passes the full
  matrix clean, and each of 26 planted defects fails the check that owns it.

### Changed

- `CaseWorkbench` is the whole App route: it renders the layout, puts the case picker (`cases`), the variants and
  the product's `rail` in the rail, and provides the selection key to the rail and the instrument. The per-group
  badge row is gone (each view shows its own lane and provenance); `WorkbenchLayout` takes a `railHead`. The
  workbench spacing is tightened (rail `clamp(248px, 19vw, 340px)`, compact group and sub-tab rows), so the drawn
  views cover half of a 1280x800 viewport.
- The variant row is a registered control (`data-control="variant"`).
- `ShellConfig.license` and `ShellConfig.visibility` are required (S5): the footer shows the product's own
  licence with no default, and a private product shows no source link. `ShellConfig.build` adds the build id to
  the footer beside the version, which must be `X.XX.XXX` (S6); both are written as `data-version` and
  `data-build`.
- `Readout` items take a numeric `value` (or `null`) with a unit or `unitless: true` and are formatted by the
  shell; `lane` and `provenance` are required on `Readout` and `PlotCard`.
- `CaseSelector` shows each case by name only (the id is written as `data-case`).
- The architecture modal takes inline SVG strings only; the URL fetch and cache are removed.

### Fixed

- The document could not scroll on a page taller than the viewport (`html, body, #root { height: 100% }`); it is
  now `height: auto; min-height: 100%` (S1).
- `[hidden]` lost to component `display` rules and showed hidden panels; it now always hides (S2). Each theme
  declares `color-scheme`, so native scrollbars and form controls follow it.
- The header navigation pushed the actions off a narrow screen; it shrinks and scrolls at every width.
  Native selects and inputs follow the theme, and sub-tab rows stay on one row.
- A partly hidden item focused by keyboard in a scrolling row (nav, tab rows, phone footer) is scrolled fully into
  view; the routed nav re-centres its active link on every route change. The contained phone footer stays one row
  with a faded end instead of wrapping into three lines over the instrument.
- Badges never wrap mid-label; stacked views in a panel keep a gap.
- A scrolling row reveals the reader's focused item even when a route change re-runs its effect afterwards (the
  late effect had scrolled a focused link back out of view; the navigation e2e caught it as a flaky failure), and
  the reveal is instant.
- Units are bilingual where they are words (`unit: { en: 'people', es: 'personas' }`) in `Readout`, `Gauge`, `Knob` and the
  chart axes; a Spanish reader no longer meets an English unit. `formatNumber` shows every integer digit of a count
  (27,345, not 27,350); significant digits round only the fraction. `Verdict compact` puts the title and the verdict
  on one row, for a verdict above a drawing.
- Found by the gate on the product template: `CaseSelector` resolves a `?case=` deep link once an asynchronous case
  list arrives (it adopted on mount only, and wrote the default case into the URL first), and its modified badge
  names the case instead of its id and wraps in the rail; the architecture validation no longer reads a marker
  reference (`url(#dc5-arrow)`) as a hex colour; the gate's reach check tests a fragment of a wrapped inline link,
  not the empty centre of its box. The fixture now loads its cases asynchronously and carries a wrapped link.

- `ChromeStrings` typed each value as `string`; with `as const` the English literals made the Spanish table
  unassignable and `tsc` 5.9 failed, which also failed the build that `npm ci` runs.

## [0.06.013] - 2026-09-26

### Added

- `publish-npm.yml`: trusted publishing to npm from a GitHub release (OIDC, provenance attached, no token stored).
  npm no longer issues 2FA-bypass tokens, which is why 0.6.9 to 0.6.12 never reached the registry; this release
  is the first published since 0.6.8 and carries everything those four entries describe.

## [0.06.012] - 2026-09-25

### Added

- Continuous integration, for the first time in this package: build, the node test suite, and the
  guards every product repo already carries (no tracked `.env` or `dist/`, no leaked local path,
  no em-dash or emoji per ADR-0067, the ADR-0074 CI budget gate, and version coherence per
  ADR-0068). Trunk-only triggers, a concurrency group, a timeout per job.

### Fixed

- `VERSION` had stayed at `0.06.008` through three tagged releases while `package.json` moved to
  `0.6.11`, and `0.06.010` and `0.06.011` had no changelog entry. All four sources now agree, and the
  two entries below are transcribed from the commits they tag.
- Twenty-two em-dashes in comments, docstrings, the README, this changelog and one UI string
  (`CaseSelector.lockedNote`), replaced per ADR-0067.

## [0.06.011] - 2026-09-24

### Fixed

- On a phone viewport the focus HUD no longer overflows: below 860px it is a four-column grid with
  ellipsised labels and compact value text instead of a horizontally scrolling flex row.

## [0.06.010] - 2026-09-24

### Added

- `FocusShell`, the shell-owned full-viewport scenario focus frame (ADR-0070): the product supplies
  its instrument (`stage`), its controls (`rail`), a title, a description and HUD readouts; the shell
  owns the layout, the language and theme toggles, the exit action, and the phone breakpoint that
  stacks stage over rail. Exported from the package barrel with its props type and a contract test.

## [0.06.009] - 2026-09-24

### Fixed

- Keep route navigation in the same compact header row on narrow screens, with keyboard-accessible horizontal route scrolling and no document overflow.
- Keep complete mobile footer provenance accessible in one horizontally scrollable row instead of consuming instrument height.

### Changed

- Build the distributable during Git dependency installation, so a pinned source revision can be consumed while registry publication is unavailable.

## [0.06.006] - 2026-09-10

### Fixed

- The repository link now uses the supported `CodeXml` icon. Lucide 1.x removed the `Github` export, which broke consumer browser builds despite satisfying the shell's declared peer range. The accessible repository link and destination remain intact.
- Development validation now uses Lucide 1.43.0, with a browser-bundle regression test that resolves its actual ESM exports instead of externalizing the dependency.

## [0.06.005] - 2026-09-10

### Added

- Optional bilingual `footer.attribution` (or `false`) and `footer.license` let applications use their actual authorship/privacy requirements and code license while retaining the shared shell. Existing consumers keep their previous footer by default.

## [0.06.004] - 2026-09-06

### Fixed

- **A wide table in a vertical sub-tab panel pushed the page past the viewport.** The
  `.subtabs-vertical` grid used a bare `1fr` panel track, which is `minmax(auto, 1fr)`: the
  panel's min-content width is the table's width, so the grid sized itself to the table
  instead of letting the table scroll inside its wrapper (ADR-0071 rule 3). Measured on
  Porvenir's Datasets tab at 1280x800: the panel column rendered 1380px wide on a 1280px
  viewport. The track is now `minmax(0, 1fr)`, and `.subtabs`, `.subtabpanels` and
  `.subtabpanel` carry `min-width: 0` beside `.tabs` and `.tabpanel`.
- **On a contained surface (`.app-shell.fixed`) the footer took 178px.** A product's
  provenance and disclaimer wrapped into five lines at 1600x900 and the instrument fell from
  56 to 42 percent of the viewport, under the ADR-0071 rule 8 floor. The footer keeps its
  text (ADR-0016 s2) and is set compact on fixed routes only: two to three lines.

## [0.06.003] - 2026-09-06

### Added

- **`ShellConfig.fixedRoutes` and `ShellConfig.fixed`**, the per-route opt-in to the contained
  layout ADR-0071 rule 1 requires (the app surface IS the viewport; the one container that
  owns long content scrolls, the document never does). `styles.css` has carried
  `.app-shell.fixed` since the containment fix with the note "apps that fill the viewport add
  it", and no app could: `AppShell` rendered a fixed class string. Measured on Porvenir before
  this field existed: every tab of the App route scrolled the document by 200 to 770px at
  1600x900, and the ADR gate could not see it because it never measured scrollHeight. A route
  in `fixedRoutes` (exact for `/`, prefix for any other path) gets the class; `fixed: true`
  contains every route of a single-surface app. Nothing changes for consumers that set neither.

### Fixed

- **`test/layout-primitives.test.ts` could not see a compound or descendant override.** It
  inspected only blocks whose selector list contained exactly `.page-body`; appending
  `.app-shell .page-body { max-width: 100%; margin-inline: 0 }` to the stylesheet removed the
  reading cap and the centering from every product and all five tests passed. The test now
  walks every rule whose subject carries the class, requires the plain rule to hold the
  intended value, and refuses any competing declaration outside the documented `.wide`
  opt-in; proven on that exact override (two failures) and clean on the shipped stylesheet.

## [0.06.002] - 2026-09-03

### Added

- **`CaseSelector layout="select"`**, the compact one-of-N picker ADR-0071 rule 7 asks for:
  a native dropdown with one `optgroup` per category, preserving the category structure the
  chip layout carries. The chip layout spends vertical space linearly in the number of cases,
  and that space comes out of the instrument on every render. Measured on Porvenir at
  2560x1440: ten cases in four categories occupied a 308px block, 21 percent of the viewport,
  for a choice one control expresses. Default stays `chips`, so nothing changes for existing
  consumers until they opt in.

## [0.06.001] - 2026-09-03

### Fixed

- **Every prose page in every product on this shell rendered full-bleed.** `styles.css` defined
  `.page-body { max-width: var(--maxw) }`, the 1200px reading measure ADR-0017 s1.1 specifies, and
  then 216 lines later a containment fix added a second unscoped `.page-body { max-width: 100% }`.
  CSS takes the last one, so the cap was silently removed everywhere. Measured on Porvenir at
  1600x900: the doc routes rendered 1600px wide instead of 1200px centered, so body text ran the
  full width of the display.

  The overriding rule was itself written to fix a real bug (a `nowrap` row sizing its whole column
  and pushing the page wider than the viewport, ADR-0071 rule 3). Containment is about letting a box
  SHRINK below its content, which is `min-width: 0`; capping it at 100% does nothing for that and
  costs the measure. Changed to `min-width: 0`. `.page-body.wide` is more specific and still wins,
  so workbench routes keep the full viewport.

  Nothing could see this. The package built, the types were correct, and every consumer imported the
  right class. `test/layout-primitives.test.ts` now asserts that the LAST declaration of a capped
  property on each layout primitive is the intended one, so a later rule overriding a primitive fails
  here instead of shipping to every app. Verified non-vacuous: re-adding the rule fails the test.

## [0.06.000] - 2026-08-23

### Added

- **Bilingual architecture diagrams (ADR-0058).** The ArchitectureModal panel now carries
  `data-arch-lang`, and the stylesheet ships the three rules that act on it. A diagram tags each
  translatable `<text>` twice at the same coordinates, `class="... l-en"` and `class="... l-es"`,
  and exactly one is shown. Diagrams previously rendered English text inside a fully Spanish UI,
  which was the last untranslated surface in an otherwise bilingual shell.

  ONE file carries both languages on purpose. Two files would be two things to keep in step, and
  the one not on screen is the one that goes stale. Anything language-neutral, a number, a file
  name, an identifier, needs no pair.

  Backwards compatible: a diagram with no `l-en`/`l-es` classes renders exactly as before.

### Fixed

- `npm test` listed its test files by hand, so a newly added test file silently never ran. It now
  discovers `test/**/*.test.ts(x)`, which immediately picked up two tests that had been invisible.

## [0.05.000] - 2026-08-03

### Added

- `WorkbenchShell`, a typed authenticated-console frame with shared route rendering, desktop sidebar,
  mobile bottom navigation and extension slots for product-owned brand, sidebar trust/actions, command
  surface, account/chat controls, overlays and canonical content.
- A server-rendered contract test proving route activation, slot preservation, the main-content
  landmark and overlay placement without coupling the package to product state.

### Changed

- The shell now consumes the stable `react-router` core peer contract across major versions 6, 7 and
  8. Browser applications can keep `react-router-dom` 6/7, while core-only Router 8 applications are
  supported without a downgrade. The package is built/tested against 8.3.0 and retains `AppShell`.
- Package, display version, lockfile, README and changelog now advance together for the npm release.

## [0.04.000] - 2026-07-28

### Added (the ADR-0071 UI floor, so every product inherits it instead of fixing it alone)
- **`.page-body.wide`**: a workbench is not prose. App surfaces take the full viewport; the 1200px
  reading measure (`--maxw`) stays for prose pages. Capping an instrument at a reading width discarded
  400px on a 1600px display and over half of a 2560px one, which is why the visualization read as a
  thumbnail across the whole product line.
- **`.app-shell.fixed`**: an app surface sized by flex rather than by a hardcoded guess at the chrome.
  Products were computing `calc(100dvh - 150px)` while real chrome measured 175px, leaving a few pixels
  of scroll; the constant also has to be maintained whenever the header or footer changes.
- **`.app-shell.fixed .site-footer { margin-top: 0 }`**: the prose footer margin (3rem) is dead space in
  a viewport-filling app. It was exactly the 48px gap users saw above the footer.

### Changed
- **The tab bar is a single row.** `flex-wrap: wrap` let a 12-to-18 tab bar occupy two and three rows,
  and every extra row is vertical space taken from the content permanently, on every render.
- **Layout containment.** `html, body { overflow-x: hidden }` plus `min-width: 0` and `max-width: 100%`
  on `.tabs`, `.tabpanel` and `.tablist`. A flex or grid item defaults to `min-width: auto` and will not
  shrink below its content, so a single `nowrap` row silently sized the page to 1817px on a 1600px
  viewport and the user had to drag sideways to reach the right edge.

### Note for consumers
A tab row that must scroll horizontally MUST NOT use `overflow-x` on the row itself if it hosts dropdown
menus: in CSS a box cannot keep `overflow-y: visible` when the other axis is anything else, so the
declared value computes to `auto` and the row clips its own menu. Either keep the row short enough not to
scroll (group the tabs, per ADR-0071) or position the menu `fixed`.

# Changelog

All notable changes to this product. Format: `X.XX.XXX` (display, see the workspace `versioning.md`); stays `0.x` while pre-1.0. Tag every release.

## [0.03.000] · 2026-07-04

### Added
- **`usePausedViz` + `createVizLoop`**, a no-compute-bomb animation loop for canvases/3D views:
  default paused, run-once-then-stop (looping opt-in), optional `durationMs` hard cap, and auto-halt
  on a hidden tab (visibilitychange). The state machine (`createVizLoop`) is framework-free with
  injected `requestAnimationFrame`/`cancelAnimationFrame`, unit-tested with a fake clock (10 tests).
  `usePausedViz` is the React wrapper. Animated views should mount through it instead of calling rAF
  directly. Enforces the portfolio "no autoplay, no compute bomb" rule at the shell level.
- **`CaseSelector` v2**, shared source + case picker. Chips show `ID · name`; cases render in
  labelled category groups; an optional first-level `Synthetic | Real | Uploaded` source control
  filters the deck and shows a locked-knobs explanation on non-synthetic lanes; a "modified from CASE"
  divergence badge with reset; opt-in `?case=` deep-linking. Pure model (`caseModel.ts`) unit-tested
  (6 tests). Closes the inherited selector defects portfolio-wide (deep-review 1.6.1-1.6.4).
- Establishes the shell's first test harness (`npm test` → `node --test` + `tsx`; 16 tests).

## [0.02.000] · 2026-07-03

### Added
- Adopt the `X.XX.XXX` versioning scheme: a `VERSION` file as the single source of truth, this `CHANGELOG`, and the first git tag. Baseline documenting the current shipped state; later changes are versioned by nature (major/minor/patch).
## [0.06.007] - 2026-09-10

### Fixed

- Architecture dialogs keep keyboard focus within the modal and return it to the opener on close. Tabs support arrow keys, Home and End with explicit tab-panel relationships.
- Architecture diagrams offer a contained native-size reading view and a fit toggle in English and Spanish. Native-size viewing preserves authored text size on mobile while retaining the selected theme and language.
- A real Chromium consumer checks keyboard navigation, Escape, focus restoration, native-size scrolling and diagram fit in both languages and themes at mobile and desktop widths (`npm run test:browser`).
## [0.06.008] - 2026-09-10

### Fixed

- All configured page routes remain reachable on mobile through a compact second header row. Links scroll horizontally inside the header, retain their active-page semantics and remain visible when reached by keyboard focus.
- Real-browser navigation tests exercise all six routes by click and keyboard at 320, 390 and 1440 px, in EN/ES and both themes. They verify viewport containment and a header below 100 px so the main instrument retains most of the viewport.
## [0.21.000] - 2026-11-05

### Added

- Add `ShellConfig.immersiveRoutes` for route-specific full-viewport story framing. The route keeps the skip link and product identity on the main landmark while the shell omits header and footer; phone layouts return to document scrolling.
- Add the bounded `railWidth` API to `WorkbenchLayout` and `CaseWorkbench`, with shared compact rail spacing for measured workbench layouts.

### Fixed

- Make a filling `PlotCard` containing a `Stage` and a direct child marked `data-caos-plot-control` allocate drawing height to the stage while keeping the control reachable, with no product CSS override.

### Adoption

- Products use `immersiveRoutes` and `railWidth` for guided full-screen stories and tuned desktop rails, then remove CSS overrides of shell-reserved classes.

### Strict test typing

Precise gate declarations and test-only annotations support the complete strict source/test/browser graph. `npm run check:tests` checks that graph; the normal unit suite includes one bounded compiler journey and compile-only negative public API contracts. Runtime code, dependency pins, defaults and prior assertions are preserved.
