# Validation: workbench and showcase primitives

## SHW-074 current callout measurements

`e2e/scene-callouts-transient.test.ts` renders the shared component and stylesheet in Chromium at 390 × 844, dark
Spanish. The fixture temporarily withholds native card observations while continuing to sample visible rectangles and
leaders on animation frames. With the original renderer, replacement cards had two visible 79 × 46.80 px intersections,
and removing a card recreated two 79 × 13.11 px intersections. Both layouts exposed the previous settled band.
The regression checks measured visibility during replacement, locale and value changes, resizing, adding, reordering,
removing and exchanging widths between full and partial rows. A genuinely missing card box keeps the overlays hidden,
even if a disconnected observer delivery is replayed. Anchored callouts follow moving anchors, and visibility recovers
for unchanged bands. A second browser check updates values every frame, replaces wrapped cards in one commit and
changes the root font size without any React prop change. It checks both motion preferences and a font-driven exchange
between full and partial rows. The revised renderer also passed separate native Chromium compositor captures.

## SHW-076 phone StoryFrame navigation

The 0.26.5 packed-template capture at 390 × 844 showed the active second tab fully in view while the first tab's verb began at x = −50 CSS px inside a 350 px scrollport (`scrollLeft = 70`). The stepper was horizontally scrollable, but this state exposed an incomplete label as though it were readable content. The active tab changed by direct route, and an independent same-origin browser measurement reproduced the crop.

The chosen correction is one full-scrollport-width tab per snap position below the phone breakpoint. The existing Previous and Next controls remain the explicit route affordance; the tab row keeps all deep links and keyboard access. Native captures then exposed that the three action buttons also exceeded the 280 px content width on a 320 px phone, so the controls now wrap and the gate checks each button against the viewport. A compact multi-row tab grid is rejected because a six-step Spanish story would add variable-height rows and consume a larger fraction of the short phone viewport. Shrinking every tab to fit one row is rejected because it reduces label readability and still cannot fit six localized labels at 320 px. Separate scroll buttons duplicate the existing step navigation and add focus targets without exposing additional step information.

The browser test exercises 3-step and 6-step stories at 320, 360, 390, 430 and 520 CSS px, in English/Spanish and light/dark. For every active step reached by pointer and keyboard, the test measures the actual tab and text fragments against the scrollport: the active tab and full verb fit; every other tab is wholly visible or wholly outside, never text-clipped at an edge; snapping does not scroll the document; the route/`aria-current` state agrees; and every action control remains inside the viewport. Include long localized verbs and keyboard focus at both ends. Recheck desktop/tablet navigation and existing SHW-062 behavior unchanged.

## SHW-064 to SHW-066, SHC-104, SHC-105, SHN-010 and SHG-092 to SHG-094: eight open known defects and the G21 tolerance (0.26.0)

Each row has a test that fails on 0.25.0 (the 0.25.0 source with the 0.26.0 tests, run in a copy of tag v0.25.000) for the reason the product found.

| Row | Defect | Test, red on 0.25.0 | Why it was red | 0.26.0 |
|---|---|---|---|---|
| SHW-064 | 63: a filling `PlotCard` header shrank under content taller than the card | `e2e/fill-floor.test.ts` SHW-064 | the header was 24 px (its 1.5rem min-height) at 390 x 480 in en, its two-line title and badges under the body | the header keeps its natural height (at least 40 px), title and badges inside it, the body under them, at 390 and 1280 px in en and es |
| SHC-104 | 64: a moving mark rebuilt the chart every frame | `e2e/moving-mark.test.ts` SHC-104 | ArrowRight while the mark moved left the readout on its hint ("Hover the chart to read the values") | the readout moves on ArrowRight and holds through one second of a mark moving every frame; the canvas is the same; a series change rebuilds |
| SHW-065 | 65: the header band swung through transient layouts | `e2e/scene-callouts.test.ts` SHW-065 | a stage that opened at 0 px reported 363.97 px and then the settled 86.75 px | one settled band per layout, in `onLayout` and on every frame of `--caos-callout-band`, for a stage opening at 0 px, cards out of layout for 400 ms, a story step mounted at 2560 x 1440 and a resize |
| SHW-066 | 67: the value shared the eyebrow's row | `e2e/scene-callouts.test.ts` SHW-066 | at 164 px the value began at 100.5 px while its eyebrow ended at 127.7 px (four lines beside the value) | the value is under the eyebrow; the eyebrow is at least 70% of the card's content box and two lines at most; nothing cut at 164 and 184 px in en and es |
| SHG-092 | 66: a deck whose cards all fit kept `data-deck-mode="carousel"` | `e2e/card-deck.test.ts` (five cards at 1800 px), gate plant `legit-deck-fits-wide` | the mode was `carousel`; the walk at 1600 x 900 threw "document carousel has no traversal control" in en and es, then four floors read as unvisited | the deck is a row; the walk passes |
| SHG-093 | 50: G18 reported a control clipped by its own scrolling panel under the HUD | gate plants `surface-legit-focus-hud-clipped` and `surface-focus-hud-covers` | the legit page (run on 0.25.0 as `legit-focus-hud-clipped`, before its id took the `surface-` prefix that gives the fixture its Console route) failed G18 "the HUD covers the control "Planted control under the HUD"" at 1280 x 800 | the clipped control is not reported; the visible one still is |
| SHN-010 | 68: `formatNumber` built an `Intl.NumberFormat` on every call | `test/formatNumberCache.test.ts` SHN-010 (constructions counted) | 1,000 calls with one locale and one option set built 1,000 formatters | at most one per locale and options; the text of every branch in en and es equals a fresh formatter's |
| SHG-094 | G21 judged 30 fps on a vsync quantisation step | gate plants `showcase-legit-p05-33ms` and `showcase-p05-50ms` | the legit page failed "story fifth-percentile frame rate is 29.9 fps"; the 50 ms plant failed with the old message (rate only) | 33.4 ms passes; 50 ms fails, naming the interval (50.0 ms) and the rate (20.0 fps) |
| SHC-105 | 43: a time axis read UTC days in the reader's time zone | `e2e/time-zone.test.ts` SHC-105 (America/Santiago) | the readout read "Day Jan 2, 2022" (en) and "Day 2 ene 2022" (es) for 2022-01-03 | the readout, the data table and the axis name 3 January; `'local'` still reads the 2nd |

## SHW-063 and SHC-103: the variant select, the chart readout under a scrolled page (0.25.0)

CEFOP_DinHot's full gate of its release build (shell 0.23.2) found two gaps; each has tests that fail on 0.24.0 for the reason the gate gave.

| Row | Defect | Test, red on 0.24.0 | Why it was red |
|---|---|---|---|
| SHW-063 | known defect 61: `VariantBar` had chips only, so 14 methods named by their names scrolled the rail (G5, ADR-0071.6, G18) | `test/variantBarSelect.test.tsx`, `e2e/variant-select.test.ts`, gate plants `variants-long-chips` and `legit-variants-select` | no `layout` prop: no `<select data-control="variant">`, 12 chips outside the rail (spans 31..376 in a rail of 16..248), the rail 1017 px of content in 713 px |
| SHC-103 | known defect 62: the readout moved on the browser's re-dispatch of the pointer position after a scroll | `e2e/chart-scroll-readout.test.ts`, gate plants `legit-chart-in-document` and `legit-chart-pointer-redispatch` (and `chart-readout-scroll-move`, which keeps the walk's check honest) | the readout followed a scroll-synthesised pointer; on the shell's own fixture the walk reported "document text changed during traversal (P: Step 1 . Alpha 3)" on three tabs of /experiments |

The gate's walk of the fixture showed a second event than the one in the issue: when the walk scrolls the plot away from the resting pointer the browser sends a `mouseleave` at the pointer's own coordinates, and uPlot clears the readout on it. A chart therefore holds that leave and applies it at the next real move of the pointer.

## SHW-059 to SHW-062: callout state, measured header layout, phone stepper (0.24.0)

An ADR-0082 review of CAOS_ChancaDEM on shell 0.23.2 found four defects in the shared showcase primitives; each is
fixed here, with a test that fails on 0.23.2 for the reason the review gave.

| Row | Defect | Test, red on 0.23.2 | Why it was red |
|---|---|---|---|
| SHW-059 | known defect 58: a callout's state only as its border colour (review M11) | `test/showcase.test.tsx`, `test/calloutsEs.test.tsx`, `e2e/scene-callouts.test.ts` (SHW-059) | no `data-callout-state-label` in the card |
| SHW-060 | known defect 60: header cards in declaration order on nominal heights (review M1, M3) | `test/showcase.test.tsx` (SHW-060) | boxes in declaration order; the grown card laid out at 68 px |
| SHW-061 | known defect 60 in the browser: wrapped sources, anchors in reverse x | `e2e/scene-callouts.test.ts` (SHW-061) | at 390 en the nip and css cards overlapped by 79.5 x 19.3 px; no `--caos-callout-band` |
| SHW-062 | review m4: the phone stepper cut its verbs | `e2e/story-stepper.test.ts` (SHW-062) | at 320 en the verb "Measure" was cut by 27 px |
| SHW-062 | a step wider than its row (main CI on Linux, first 0.24.0 candidate) | `e2e/story-stepper.test.ts` (SHW-062, the long-verb case) | a verb longer than the row made a 561 px step in a 280 px row; End could not show it whole |

Measured on the shell's showcase fixture callouts (`ShowcaseInstrument`) in a StoryFrame stage, eyebrow and value
overflow (`scrollWidth - clientWidth`, px) per card, before and after:

| Context | 0.23.2 | 0.24.0 |
|---|---|---|
| 390 en | 0, 0, 0 | 0, 0, 0 |
| 390 es | eyebrow 58 (feed), 34 (power) | 0, 0, 0 (the eyebrow wraps; the cards grow to 68 px) |
| 1280 en | 0, 0, 0 | 0, 0, 0 |
| 1280 es | eyebrow 43 (feed), 19 (power) | 0, 0, 0 (cards 71 px) |

The Spanish eyebrows were already cut on 0.23.2, before any state label existed; the label sits on a row of its own,
so it narrows neither the eyebrow nor the value. The eyebrow now wraps, which the measured layout makes safe.

The layout keeps the anchor x order unless that order makes two leaders cross; then the slot order with the fewest
crossings is taken, the anchor order winning every tie. At 390 with three cards in two rows the anchor order alone
crosses two leaders (the third card sits centred under the first row while its anchor is at the right).

## Focus rail and stage measurement

- SHW-071. Compose the real contained AppShell, an immersive StoryFrame and a measured Stage drawing with 23 evidence controls. At 761, 768, 900, 901 and 1280 px, require the story, drawing and x-axis to fit the viewport and the evidence panel to scroll independently to its last control without scrolling the document. At 390 and 760 px, retain the requested phone stage floor and ordinary story document flow. A nonimmersive document independently retains its existing scrolling at every tested width. Both tests cover English, Spanish and both themes.

- SHF-041, SHF-042, SHW-067. A `CaseWorkbench` opens Focus on a plotted response by its visible entry button at 1280 × 800, 1600 × 900 and 390 × 560. In desktop Focus, the test measures the response SVG itself against the 80% floor. The English and Spanish disclosures use the same rail, keep the plotted dimensions steady and let a keyboard edit change the plotted path. The short phone case scrolls the rail to a final control and keeps the page fixed. Reopening retains the control's local state. Escape returns focus and the edited case and values to the App. The standard docked workbench and SurfacePage Focus suites exercise default compatibility.
- SHW-070. With the App left on Context and a non-default sub-view, supply a separate visualization stage to Focus. Verify the stage displays that visualization, the query and selected group remain unchanged while focused, and exit returns to the original App content and sub-view.
- SHW-068. A Stage mounts under a scale and translation and resizes while its ancestor remains scaled. The test checks the untransformed layout size, the actual SVG `viewBox`, and subpixel rounding after the transform is removed. The previous observer read 431 × 265 in a layout that rounds to 434 × 266, and the SVG stayed undersized after the transform ended.
- SHW-069. A real callout layer holds at zero width until the browser makes it visible. The regression requires no visible card or leader at zero width, then three correctly sized cards and leaders. The previous implementation exposed all six elements before measurement. Existing language, clipping, wrapping, overlap and settled-band tests continue to exercise the visible state.

- SHW-072. Real browser headers exercise long value/unit pairs at390,760,768,900 and1280 px, both languages/themes and the gate wider-font profile. Independent text-fragment geometry and the actual G21 measurements must agree. Replanting the old clipping rule must fail; G15 separately hides a unit and clips a value while preserving metadata and DOM text.

## Mobile filling-card containment (issue 259)

- SHW-075. Render actual released CaseWorkbench, PlotCard and Stage components without product wrappers. At 390, 768 and 900 px plus the 901 px desktop boundary, both languages/themes, wide and normal font, and absent/present wrapped note, require head/body/note bounds inside the figure, the real SVG preserving the applicable published height contract, native wheel movement of the actual parent scroll owner, whole-note hit testing and Escape return. Check normal filling and natural-flow controls at 390, 768, 900, 901 and 1280 px. Preserve the existing 260 px mobile floor at widths through 900 and the 140 px desktop floor at 1280 and above. At the intermediate 901 px width, require containment, a nonzero drawing and a matched control without the new mobile rule; do not invent a 140 px floor there. A contained figure with collapsed painted data is a failure.
