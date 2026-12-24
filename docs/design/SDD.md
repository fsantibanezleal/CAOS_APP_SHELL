# Software design document: `@fasl-work/caos-app-shell`

This is the shell's first software design document (ADR-0075). It says what the shell is, what it promises
to products, and which test or gate plant fails when a promise breaks. The requirements live in eleven files, one per
area, under [`features/`](features/); each row names an existing test or a gate plant, and the CI step
`scripts/check_sdd.py` reads them. The behaviour itself is described in [`docs/01_structure.md`](../01_structure.md)
to [`docs/09_versions.md`](../09_versions.md); this document does not repeat those pages, it fixes the contracts and
the verification.

| Area | Prefix | Requirements file |
|---|---|---|
| Documents | SHD | [`features/documents/requirements.md`](features/documents/requirements.md) |
| Frame and navigation | SHF | [`features/frame-and-navigation/requirements.md`](features/frame-and-navigation/requirements.md) |
| Workbench | SHW | [`features/workbench/requirements.md`](features/workbench/requirements.md) |
| Charts | SHC | [`features/charts/requirements.md`](features/charts/requirements.md) |
| Controls and readouts | SHK | [`features/controls-and-readouts/requirements.md`](features/controls-and-readouts/requirements.md) |
| Numbers and units | SHN | [`features/numbers-and-units/requirements.md`](features/numbers-and-units/requirements.md) |
| Theme and language | SHT | [`features/theme-and-language/requirements.md`](features/theme-and-language/requirements.md) |
| Architecture modal | SHA | [`features/architecture-modal/requirements.md`](features/architecture-modal/requirements.md) |
| The gate | SHG | [`features/gate/requirements.md`](features/gate/requirements.md) |
| Browser transport | SHG | [`features/browser-transport/requirements.md`](features/browser-transport/requirements.md) |
| Failure diagnostics | SHG | [`features/failure-diagnostics/requirements.md`](features/failure-diagnostics/requirements.md) |
| Release and versions | SHR | [`features/release/requirements.md`](features/release/requirements.md) |

## Problem and non-goals

Problem. About 40 CAOS and Faena products each wrote their own frame, header, tab rows, charts, number formats and
checks, and the same defects returned product after product: 29 of 89 frontends carried their own uPlot wrapper, and 16 to 24 products fixed the
shrinking tab row for themselves before 0.8.0 ([`docs/05_drawings.md`](../05_drawings.md), [`docs/03_navigation.md`](../03_navigation.md)).
The shell holds every pixel rule once, as components, tokens and a measured gate, so a fix lands in one place and a product
writes no CSS or code for the frame, the header, the icons, the tab structure, the viewport, the areas, the text in
its drawings or its numbers ([`docs/README.md`](../README.md); ADR-0078 section 3).

Non-goals, each something a product author could reasonably assume:

- Product logic. The shell has no case model beyond the shape of a case (`CaseDef`), no method, no engine and no model.
- Data access. It fetches nothing and holds no artifact; a product passes values and the shell draws and formats them.
- A backend. The package is a client library plus a Node gate CLI; it serves nothing at run time (the gate's own local
  server, `gate/serve.mjs`, exists only to measure a build).
- A router. It reads `react-router` through its stable core `NavLink` contract and does not own the product's routes.
- Judging content. The gate measures what a reader would meet (overflow, cut text, contrast, drawing) and never whether the
  science or the prose is right ([`docs/07_gate.md`](../07_gate.md)).
- Per-product breakpoints, colours or frames. A product that needs one has found a gap in the shell, which is fixed here first.

## Dimensioning

Measured by a script, not estimated. Command (run from the repository root; the script is kept with the delegation
record, not in this repository):

```
python dimension.py .
```

It reads every file under `src/`, takes the exported names with the pattern `export (function|const|class|interface|type|enum) Name`
and the `export { ... } from` lists, counts lines, and maps each module to its requirement area. Exported names count re-exports, so
a name re-exported by the barrel `src/index.ts` and `src/lib/keys.ts` is counted in the module that declares it and again where
it is re-exported.

| Path | Exports | Lines | Area |
|---|---|---|---|
| `src/case/caseModel.ts` | `CaseKind`, `CaseDef`, `caseKind`, `sourcesPresent`, `CaseGroup`, `groupByCategory`, `casesInSource`, `caseTooltip`, `readCaseParam`, `withCaseParam` | 78 | workbench |
| `src/case/CaseSelector.tsx` | `CaseSelectorText`, `CaseSelectorProps`, `CaseSelector`, `CaseDef`, `CaseKind` | 263 | workbench |
| `src/chart/BarChart.tsx` | `BarDatum`, `BarChartProps`, `BarChart` | 238 | charts |
| `src/chart/text.ts` | `fontFamily`, `textWidth`, `widestLabel`, `FittedLabel`, `fitLabel`, `niceStep`, `niceTicks` | 102 | charts |
| `src/chart/UPlotChart.tsx` | `ChartSeries`, `ChartAxis`, `YMarkTone`, `YMARK_TONE_TOKENS`, `UPlotChartProps`, `seriesStyle`, `sortOrder`, `parityRange`, `rangeWithLevels`, `tickSteps`, `LOG_TABLE_FLOOR`, `logDecades`, `smallestPositive`, `repeatedLabels`, `drawMarks`, `drawYMarks`, `nearestPoint`, `decadeOnly`, `parityBox`, `clampMark`, `nudgeMark`, `overlayExtent`, `YMarkDrag`, `UPlotChart` | 856 | charts |
| `src/chart/pointer.ts` | `PointerTrack`, `PointerSample`, `SCROLL_WINDOW_MS`, `newTrack`, `scrollSynthesised`, `onRealMove`, `pointerTrack` | 75 | charts |
| `src/chart.ts` | re-exports the chart entry | 4 | charts |
| `src/content/Callout.tsx` | `Callout` | 25 | documents |
| `src/content/CardDeck.tsx` | `DECK_TEXT`, `perPageFor`, `deckWindow`, `deckPosition`, `DeckCard`, `CardDeckProps`, `CardDeck` | 204 | documents |
| `src/content/Cite.tsx` | `Citation`, `CitationsProvider`, `Cite`, `firstAppearance`, `useRefsScope`, `DocRefsScope`, `DocReferences`, `Refs`, `ReferenceList` | 206 | documents |
| `src/content/DocPage.tsx` | `DocPage`, `DocSectionProps`, `DocSection` | 95 | documents |
| `src/content/Equation.tsx` | `Equation`, `InlineMath` | 23 | documents |
| `src/content/Figure.tsx` | `Figure` | 12 | documents |
| `src/content/FlipCard.tsx` | `FLIP_LIMITS`, `FLIP_TEXT`, `FlipCardProps`, `FlipCard` | 136 | documents |
| `src/content/SubTabs.tsx` | `SubTabDef`, `SubTabsProps`, `SubTabs` | 119 | frame-and-navigation |
| `src/content/SurfacePage.tsx` | `SurfacePageProps`, `SurfacePage` | 152 | frame-and-navigation |
| `src/content/TabGroups.tsx` | `TabGroupDef`, `TabGroupsProps`, `TabGroups` | 61 | frame-and-navigation |
| `src/content/Tabs.tsx` | `TabDef`, `MAX_PEER_TABS`, `TabsProps`, `Tabs` | 117 | frame-and-navigation |
| `src/index.ts` | the public barrel (see Contracts) | 115 | (barrel) |
| `src/lib/breakpoints.ts` | `BREAKPOINTS` | 15 | frame-and-navigation |
| `src/lib/chrome.ts` | `ChromeStrings`, `chrome` | 39 | frame-and-navigation |
| `src/lib/format.ts` | `FormatOptions`, `NBSP`, `SCIENTIFIC_BELOW`, `NOT_AVAILABLE`, `formatNumber`, `formatTicks`, `useFormat` | 83 | numbers-and-units |
| `src/lib/keys.ts` | `THEME_STORAGE_KEY`, `LANG_STORAGE_KEY`, `THEME_BOOT_SCRIPT`, `STANDARD_ROUTES` | 21 | theme-and-language |
| `src/lib/lang.ts` | `Lang`, `useLangStore`, `useShellLang` | 47 | theme-and-language |
| `src/lib/SelectDisplay.tsx` | `SelectDisplay` | 68 | workbench |
| `src/lib/overflow.ts` | `useOverflowFade` | 58 | frame-and-navigation |
| `src/lib/PanelBoundary.tsx` | `PanelBoundary` | 45 | workbench |
| `src/lib/text.ts` | `BiText`, `pick` | 11 | theme-and-language |
| `src/lib/theme.ts` | `Theme`, `readTheme`, `applyTheme`, `useThemeStore`, `THEME_BOOT_SCRIPT` | 55 | theme-and-language |
| `src/lib/tokens.ts` | `SHELL_TOKENS`, `ShellToken`, `ShellColorToken`, `resolveToken`, `useThemeTokens` | 87 | theme-and-language |
| `src/lib/urlView.ts` | `replaceQueryParam`, `useUrlView`, `viewParamOf` | 49 | frame-and-navigation |
| `src/lib/usePausedViz.ts` | `PausedVizController`, `UsePausedVizOptions`, `usePausedViz` | 77 | workbench |
| `src/lib/vizLoop.ts` | `VizFrame`, `VizLoopOptions`, `VizLoopDeps`, `VizLoop`, `createVizLoop` | 160 | workbench |
| `src/lib/viewMemory.ts` | `ViewMemoryContext`, `memoryKey` | 12 | workbench |
| `src/shell/AppShell.tsx` | `ShellRoute`, `ShellConfig`, `AppShell` | 270 | frame-and-navigation |
| `src/shell/ArchitectureModal.tsx` | `ArchTab`, `ArchitectureConfig`, `validateArchitectureConfig`, `ArchitectureModal` | 196 | architecture-modal |
| `src/shell/FocusShell.tsx` | `FocusShellProps`, `FocusShell` | 111 | frame-and-navigation |
| `src/shell/useFocusMode.ts` | `FocusModeConfig`, `FocusModeOptions`, `FocusMode`, `useFocusMode` | 106 | workbench |
| `src/shell/LanguageToggle.tsx` | `LanguageToggle` | 16 | theme-and-language |
| `src/shell/routes.ts` | `STANDARD_ROUTES` | 22 | frame-and-navigation |
| `src/shell/ThemeToggle.tsx` | `ThemeToggle` | 17 | theme-and-language |
| `src/shell/WorkbenchShell.tsx` | `WorkbenchRoute`, `WorkbenchShellProps`, `WorkbenchShell` | 85 | frame-and-navigation |
| `src/workbench/CaseWorkbench.tsx` | `WorkbenchGroup`, `CaseWorkbenchProps`, `MAX_WORKBENCH_GROUPS`, `CaseWorkbench` | 226 | workbench |
| `src/workbench/focus.ts` | `FOCUS_TEXT`, `FOCUS_PARAM`, `CaseFocusConfig`, `SurfaceFocusConfig`, `ViewFocusConfig` | 54 | workbench |
| `src/workbench/Controls.tsx` | `KnobProps`, `Knob`, `ChipOption`, `ChipGroupProps`, `ChipGroup` | 97 | controls-and-readouts |
| `src/workbench/LaneBadge.tsx` | `Lane`, `LaneBadge` | 37 | workbench |
| `src/workbench/Readouts.tsx` | `Tone`, `ReadoutItem`, `ReadoutProps`, `Readout`, `GaugeZone`, `GaugeProps`, `Gauge`, `VerdictProps`, `Verdict`, `PlotCardProps`, `PlotCard` | 249 | controls-and-readouts |
| `src/workbench/Stage.tsx` | `StageSize`, `useStageSize`, `Stage` | 65 | workbench |
| `src/workbench/state.ts` | `Provenance`, `WorkbenchState`, `WorkbenchStateContext`, `useWorkbenchState`, `makeStateKey`, `isStale` | 49 | workbench |
| `src/workbench/VariantBar.tsx` | `VariantDef`, `VariantBarProps`, `VariantBar` | 79 | workbench |
| `src/workbench/ViewsRow.tsx` | `ViewsRowProps`, `ViewsRow` | 29 | workbench |
| `src/workbench/WorkbenchLayout.tsx` | `RailSection`, `WorkbenchLayoutProps`, `WorkbenchLayout` | 120 | workbench |

| Area | Modules | Exported names | Lines |
|---|---|---|---|
| (barrel) | 1 | 0 | 115 |
| architecture-modal | 1 | 4 | 196 |
| charts | 4 | 28 | 973 |
| controls-and-readouts | 2 | 16 | 346 |
| documents | 7 | 27 | 701 |
| frame-and-navigation | 12 | 28 | 919 |
| numbers-and-units | 1 | 7 | 83 |
| theme-and-language | 7 | 21 | 254 |
| workbench | 14 | 52 | 1250 |
| total | 49 | 183 | 4837 |

| Other source | Lines |
|---|---|
| `gate/run.mjs` | 1036 |
| `gate/inpage.mjs` | 1416 |
| `gate/areas.mjs` | 698 |
| `gate/png.mjs` | 149 |
| `gate/serve.mjs` | 101 |
| `bin/caos-shell-gate.mjs` | 74 |
| `styles.css` | 829 |
| `chart.css` | 24 |

Requirements per area (counted from the nine files at the time of writing; `scripts/check_sdd.py` keeps them in step):

| Area | Prefix | Requirements |
|---|---|---|
| documents | SHD | 85 |
| frame-and-navigation | SHF | 30 |
| workbench | SHW | 36 |
| charts | SHC | 29 |
| controls-and-readouts | SHK | 12 |
| numbers-and-units | SHN | 9 |
| theme-and-language | SHT | 10 |
| architecture-modal | SHA | 4 |
| gate | SHG | 55 |
| total | | 270 |

Tests that verify them: 27 unit files in `test/` (node test runner) and the gate self-test `test/gate-selftest.mjs`, 18 browser files in `e2e/`
(Playwright Chromium), and 181 plants in `PLANTS` of `test/gate-selftest.mjs` (and 3 legitimate pages in `LEGIT`). The coverage is shown by the report that
delivered this document, not duplicated here.

## Technology and versions

Read from `package.json` (version 0.10.0 at the time of writing; the 0.11.0 work is on `develop`). The package is ESM only
(`"type": "module"`), built by `tsup` to `dist/` with three entries (`index`, `chart`, `keys`), TypeScript `strict`, target ES2022, JSX `react-jsx`
(`tsconfig.json`, `tsup.config.ts`). CSS ships as two static files, not through the bundler.

Peer dependencies (the product provides them):

| Package | Range | Used for | Alternative considered |
|---|---|---|---|
| `react`, `react-dom` | `^18 \|\| ^19` | every component | none recorded |
| `react-router` | `^6 \|\| ^7 \|\| ^8` | `NavLink` in the header route row; built and tested against 8.3.0 (CHANGELOG 0.05.000) | the shell used to require one major; since 0.05.000 it uses the stable core `NavLink` contract so Router 6 and 7 applications (with `react-router-dom`) keep working without a downgrade |
| `lucide-react` | `>=0.400.0` | the icon set, sized by context | an own icon set was not taken; the 0.06.006 change replaced `Github` (removed in Lucide 1.x) with `CodeXml` after it broke consumer builds (CHANGELOG 0.06.006) |
| `katex` | `^0.16.0` | `Equation` and `InlineMath` | none recorded |
| `zustand` | `^4 \|\| ^5` | the theme and language stores | none recorded |
| `uplot` | `^1.6.30`, optional | `UPlotChart` (the `/chart` entry); a product that draws no chart does not need it | hand-drawn SVG charts per product (29 of 89 frontends); `BarChart` is the categorical chart without uPlot |
| `playwright` | `>=1.40`, optional | the gate CLI (`caos-shell-gate`), in the consuming project | none recorded |

Development dependencies (pinned or ranged as `package.json` states):

| Package | Version | Used for |
|---|---|---|
| `@playwright/test` | 1.66.0 (exact) | the browser suites in `e2e/` and the gate self-test |
| `@types/node` | 24.19.5 (exact), with locked `undici-types` 7.24.6 | declared Node API types for native test compilation; no runtime or public peer dependency |
| `esbuild` | 0.28.1 (exact, also an `overrides` entry) | the bundler under `tsup` and the fixture build |
| `lucide-react` | 1.43.0 (exact) | the installed Lucide for the bundle test (`test/lucideCompatibility.test.ts`) |
| `uplot` | 1.6.32 (exact) | the installed uPlot for the chart tests |
| `react`, `react-dom`, `@types/react`, `@types/react-dom` | `^19.0.0` | build and tests |
| `react-router` | `^8.3.0` | build and tests |
| `katex`, `@types/katex` | `^0.16.11`, `^0.16.7` | build and tests |
| `tsup`, `tsx`, `typescript`, `zustand` | `^8.3.5`, `^4.23.0`, `^5.7.3`, `^5.0.2` | build, test runner loader, type check, stores |

Support policy. `SECURITY.md` states that the project is developed on a rolling basis: fixes go to the latest release on `main` and older tags are
not maintained. The shell states no Node or browser support matrix of its own: UNVERIFIED (searched `package.json`, `README.md`, `CONTRIBUTING.md`,
`SECURITY.md` and `.github/workflows/ci.yml` for an `engines` field or a browser list; none exists). The gate runs Chromium only.
Products pin the shell exactly (ADR-0078 section 5, [`docs/08_releasing.md`](../08_releasing.md)).

## Contracts

Package entries (`package.json` `exports`):

| Entry | What it gives | Source |
|---|---|---|
| `@fasl-work/caos-app-shell` | the components, hooks and helpers below | `src/index.ts` |
| `@fasl-work/caos-app-shell/chart` | `UPlotChart` and its pure helpers, a separate entry so that a product without a chart needs no uPlot | `src/chart.ts` |
| `@fasl-work/caos-app-shell/keys` | the storage keys and the boot script, free of React, for an `index.html` build step | `src/lib/keys.ts` |
| `.../styles.css`, `.../chart.css` | the two stylesheets: tokens, frame, components; and the chart's own rules | `styles.css`, `chart.css` |
| `.../reserved-classes.json` | the classes the stylesheets define, as `components`, `modifiers` and `classes` (generated by `scripts/reserved-classes.mjs` on `prebuild`) | `reserved-classes.json` |
| `.../serve`, `.../gate` | the Pages-faithful server and the gate run as a module | `gate/serve.mjs`, `gate/run.mjs` |
| `caos-shell-gate` (bin) | the gate CLI | `bin/caos-shell-gate.mjs` |

Public API of the main entry by group, with the module that declares each value and its types (types are named, with their file):

| Group | Kind | Names | File |
|---|---|---|---|
| Frame and shell | values | `AppShell` | `src/shell/AppShell.tsx` |
| Frame and shell | types | `ShellConfig`, `ShellRoute` | `src/shell/AppShell.tsx` |
| Frame and shell | values | `STANDARD_ROUTES` | `src/shell/routes.ts` |
| Frame and shell | values | `WorkbenchShell` | `src/shell/WorkbenchShell.tsx` |
| Frame and shell | values | `FocusShell` | `src/shell/FocusShell.tsx` |
| Frame and shell | types | `FocusShellProps` | `src/shell/FocusShell.tsx` |
| Frame and shell | types | `WorkbenchRoute`, `WorkbenchShellProps` | `src/shell/WorkbenchShell.tsx` |
| Frame and shell | values | `ArchitectureModal` | `src/shell/ArchitectureModal.tsx` |
| Frame and shell | values | `validateArchitectureConfig` | `src/shell/ArchitectureModal.tsx` |
| Frame and shell | types | `ArchitectureConfig`, `ArchTab` | `src/shell/ArchitectureModal.tsx` |
| Frame and shell | values | `ThemeToggle` | `src/shell/ThemeToggle.tsx` |
| Frame and shell | values | `LanguageToggle` | `src/shell/LanguageToggle.tsx` |
| Theme, language, tokens, keys | values | `useThemeStore`, `applyTheme`, `readTheme`, `THEME_BOOT_SCRIPT` | `src/lib/theme.ts` |
| Theme, language, tokens, keys | values | `THEME_STORAGE_KEY`, `LANG_STORAGE_KEY` | `src/lib/keys.ts` |
| Theme, language, tokens, keys | values | `SHELL_TOKENS`, `resolveToken`, `useThemeTokens` | `src/lib/tokens.ts` |
| Theme, language, tokens, keys | types | `ShellColorToken`, `ShellToken` | `src/lib/tokens.ts` |
| Theme, language, tokens, keys | types | `Theme` | `src/lib/theme.ts` |
| Theme, language, tokens, keys | values | `useLangStore`, `useShellLang` | `src/lib/lang.ts` |
| Theme, language, tokens, keys | types | `Lang` | `src/lib/lang.ts` |
| Theme, language, tokens, keys | values | `pick` | `src/lib/text.ts` |
| Theme, language, tokens, keys | types | `BiText` | `src/lib/text.ts` |
| Numbers | values | `formatNumber`, `formatTicks`, `useFormat`, `NBSP`, `NOT_AVAILABLE`, `SCIENTIFIC_BELOW` | `src/lib/format.ts` |
| Numbers | types | `FormatOptions` | `src/lib/format.ts` |
| Navigation and views in the URL | values | `Tabs` | `src/content/Tabs.tsx` |
| Navigation and views in the URL | values | `MAX_PEER_TABS` | `src/content/Tabs.tsx` |
| Navigation and views in the URL | types | `TabsProps` | `src/content/Tabs.tsx` |
| Navigation and views in the URL | values | `TabGroups` | `src/content/TabGroups.tsx` |
| Navigation and views in the URL | types | `TabGroupDef`, `TabGroupsProps` | `src/content/TabGroups.tsx` |
| Navigation and views in the URL | types | `TabDef` | `src/content/Tabs.tsx` |
| Navigation and views in the URL | values | `SubTabs` | `src/content/SubTabs.tsx` |
| Small cards (0.14.0) | values | `FlipCard`, `FLIP_LIMITS`, `FLIP_TEXT` | `src/content/FlipCard.tsx` |
| Small cards (0.14.0) | types | `FlipCardProps` | `src/content/FlipCard.tsx` |
| Small cards (0.14.0) | values | `CardDeck`, `DECK_TEXT`, `deckPosition`, `deckWindow`, `perPageFor` | `src/content/CardDeck.tsx` |
| Small cards (0.14.0) | types | `CardDeckProps`, `DeckCard` | `src/content/CardDeck.tsx` |
| Focus mode for the App (0.14.0) | values | `FOCUS_TEXT`, `FOCUS_PARAM` | `src/workbench/focus.ts` |
| Focus mode for the App (0.14.0) | types | `CaseFocusConfig` | `src/workbench/focus.ts` |
| Focus mode for a surface App (0.16.0) | types | `SurfaceFocusConfig`, `ViewFocusConfig` | `src/workbench/focus.ts` |
| Focus mode for a surface App (0.16.0) | values | `useFocusMode` | `src/shell/useFocusMode.ts` |
| Focus mode for a surface App (0.16.0) | types | `FocusMode`, `FocusModeConfig`, `FocusModeOptions` | `src/shell/useFocusMode.ts` |
| Navigation and views in the URL | types | `SubTabDef` | `src/content/SubTabs.tsx` |
| Navigation and views in the URL | types | `SubTabsProps` | `src/content/SubTabs.tsx` |
| Navigation and views in the URL | values | `SurfacePage` | `src/content/SurfacePage.tsx` |
| Navigation and views in the URL | types | `SurfacePageProps` | `src/content/SurfacePage.tsx` |
| Navigation and views in the URL | values | `useUrlView`, `viewParamOf`, `replaceQueryParam`, `removeQueryParam` | `src/lib/urlView.ts` |
| Navigation and views in the URL | values | `BREAKPOINTS` | `src/lib/breakpoints.ts` |
| Documents | values | `Callout` | `src/content/Callout.tsx` |
| Documents | values | `Equation`, `InlineMath` | `src/content/Equation.tsx` |
| Documents | values | `Figure` | `src/content/Figure.tsx` |
| Documents | values | `CitationsProvider`, `Cite`, `Refs`, `ReferenceList`, `DocReferences`, `DocRefsScope`, `firstAppearance` | `src/content/Cite.tsx` |
| Documents | types | `Citation` | `src/content/Cite.tsx` |
| Documents | values | `DocPage`, `DocSection` | `src/content/DocPage.tsx` |
| Documents | types | `DocSectionProps` | `src/content/DocPage.tsx` |
| Cases and the workbench | values | `CaseSelector` | `src/case/CaseSelector.tsx` |
| Cases and the workbench | types | `CaseSelectorProps`, `CaseSelectorText` | `src/case/CaseSelector.tsx` |
| Cases and the workbench | values | `caseKind`, `casesInSource`, `caseTooltip`, `groupByCategory`, `readCaseParam`, `sourcesPresent`, `withCaseParam` | `src/case/caseModel.ts` |
| Cases and the workbench | types | `CaseDef`, `CaseGroup`, `CaseKind` | `src/case/caseModel.ts` |
| Cases and the workbench | values | `WorkbenchLayout` | `src/workbench/WorkbenchLayout.tsx` |
| Cases and the workbench | types | `RailSection`, `WorkbenchLayoutProps` | `src/workbench/WorkbenchLayout.tsx` |
| Cases and the workbench | values | `CaseWorkbench`, `MAX_WORKBENCH_GROUPS` | `src/workbench/CaseWorkbench.tsx` |
| Cases and the workbench | types | `CaseWorkbenchProps`, `WorkbenchGroup` | `src/workbench/CaseWorkbench.tsx` |
| Cases and the workbench | values | `VariantBar` | `src/workbench/VariantBar.tsx` |
| Cases and the workbench | types | `VariantBarProps`, `VariantDef` | `src/workbench/VariantBar.tsx` |
| Cases and the workbench | values | `LaneBadge` | `src/workbench/LaneBadge.tsx` |
| Cases and the workbench | types | `Lane` | `src/workbench/LaneBadge.tsx` |
| Cases and the workbench | values | `Gauge`, `PlotCard`, `Readout`, `Verdict` | `src/workbench/Readouts.tsx` |
| Cases and the workbench | types | `PlotCardProps`, `ReadoutProps`, `VerdictProps` | `src/workbench/Readouts.tsx` |
| Cases and the workbench | values | `ChipGroup`, `Knob` | `src/workbench/Controls.tsx` |
| Cases and the workbench | types | `ChipGroupProps`, `ChipOption`, `KnobProps` | `src/workbench/Controls.tsx` |
| Cases and the workbench | values | `Stage`, `useStageSize` | `src/workbench/Stage.tsx` |
| Cases and the workbench | values | `ViewsRow` | `src/workbench/ViewsRow.tsx` |
| Cases and the workbench | types | `ViewsRowProps` | `src/workbench/ViewsRow.tsx` |
| Showcase stories | values | `StoryFrame` | `src/workbench/StoryFrame.tsx` |
| Showcase stories | types | `StoryAccent`, `StoryFrameProps`, `StoryStep` | `src/workbench/StoryFrame.tsx` |
| Showcase stories | values | `SceneCallouts` (props `items`, `className`, `placement`, `onLayout` since 0.24.0; the header layer sets `--caos-callout-band`), `layoutSceneCallouts` (optional measured `heights` since 0.24.0) | `src/workbench/SceneCallouts.tsx` |
| Showcase stories | types | `CalloutBox`, `CalloutState`, `SceneCalloutDef`, `CalloutHeights` (0.24.0, not yet exported from the package index) | `src/workbench/SceneCallouts.tsx` |
| Showcase stories | values | `Scene3DFrame` | `src/workbench/Scene3DFrame.tsx` |
| Showcase stories | types | `Scene3DFrameProps` | `src/workbench/Scene3DFrame.tsx` |
| Showcase stories | values | `LinkedViewProvider`, `createLinkedViewStore`, `useLinkedItem`, `useLinkedView`, `useLinkedCursor` | `src/workbench/linkedViews.tsx` |
| Showcase stories | types | `LinkedViewSide`, `LinkedViewState`, `LinkedViewStore`, `SelectionOrigin` | `src/workbench/linkedViews.tsx` |
| Showcase stories | values | `flyCamera`, `prefersReducedMotion`, `runStagedTransition` | `src/workbench/motion.ts` |
| Showcase stories | types | `CameraFlyOptions`, `CameraFrame`, `CameraPose`, `MotionOptions`, `MotionStage` | `src/workbench/motion.ts` |
| Showcase stories | values | `cameraForBounds`, `detailTier`, `explodedOffsets`, `flowSpeed`, `sceneEnvironment` | `src/workbench/scene3d.ts` |
| Showcase stories | types | `DetailTier`, `ExplodedPart`, `SceneBounds`, `SceneEnvironment`, `Vec3` | `src/workbench/scene3d.ts` |
| Cases and the workbench | types | `StageSize` | `src/workbench/Stage.tsx` |
| Cases and the workbench | values | `isStale`, `makeStateKey`, `useWorkbenchState`, `WorkbenchStateContext` | `src/workbench/state.ts` |
| Cases and the workbench | types | `Provenance`, `WorkbenchState` | `src/workbench/state.ts` |
| Cases and the workbench | types | `GaugeProps`, `GaugeZone`, `ReadoutItem`, `Tone` | `src/workbench/Readouts.tsx` |
| Drawings without uPlot | values | `BarChart` | `src/chart/BarChart.tsx` |
| Drawings without uPlot | types | `BarChartProps`, `BarDatum` | `src/chart/BarChart.tsx` |
| Drawings without uPlot | values | `fitLabel`, `fontFamily`, `niceStep`, `niceTicks`, `textWidth`, `widestLabel` | `src/chart/text.ts` |
| Drawings without uPlot | types | `FittedLabel` | `src/chart/text.ts` |
| Boundaries and animation | values | `PanelBoundary` | `src/lib/PanelBoundary.tsx` |
| Boundaries and animation | values | `usePausedViz` | `src/lib/usePausedViz.ts` |
| Boundaries and animation | types | `PausedVizController`, `UsePausedVizOptions` | `src/lib/usePausedViz.ts` |
| Boundaries and animation | values | `createVizLoop` | `src/lib/vizLoop.ts` |
| Boundaries and animation | types | `VizFrame`, `VizLoop`, `VizLoopOptions`, `VizLoopDeps` | `src/lib/vizLoop.ts` |

The chart entry (`src/chart.ts`) exports the values `drawMarks`, `drawYMarks`, `LOG_TABLE_FLOOR`, `logDecades`, `nearestPoint`, `parityRange`, `rangeWithLevels`,
`repeatedLabels`, `seriesStyle`, `smallestPositive`, `sortOrder`, `tickSteps`, `UPlotChart`, `YMARK_TONE_TOKENS`, `decadeOnly`, `parityBox`, `clampMark`,
`nudgeMark`, `overlayExtent`, and the types `ChartAxis`, `ChartSeries`, `UPlotChartProps`, `YMarkDrag`, `YMarkTone`, all from `src/chart/UPlotChart.tsx`.

Reserved CSS classes. `reserved-classes.json` lists the classes the shell styles: `components` (a class the shell styles on its own, for example `chip`, `tablist`,
`caos-plot`, `page-body`, `caos-surface`, `skip-link`), which a product never restyles, and `modifiers` (a state or variant used only joined to another class, for
example `on`, `active`, `fill`, `wide`, `compact`, `fixed`, `contain`), which a product may join to its own class and never use alone. The template's web-baseline guard
reads this file from the installed package. The counts and the separation are held by SHT-001 and SHT-005.

`data-*` attributes. The gate reads these (counted from `gate/run.mjs` and `gate/inpage.mjs`): `data-control`, `data-case`, `data-case-workbench`, `data-plot`, `data-instrument`,
`data-rail`, `data-state`, `data-state-key`, `data-stale`, `data-drawn`, `data-ticks-repeat`, `data-readout`, `data-tab`, `data-panel`, `data-stage`, `data-chart`,
`data-text-overlap` (the value `allowed` lets a drawing cross labels on purpose), `data-refs`, `data-no-refs-reason`, `data-doc-references`, `data-doc-page`, `data-doc-section`, `data-area`, `data-method-kind`, `data-callout`, `data-glossary`, `data-stat`, `data-stat-unit`, `data-stat-source`, `data-qa`, `data-question`, `data-answer`, `data-floor-waiver`, `data-replay-only`,
`data-theme`, `data-brand`, `data-version`, `data-build` and `data-caos-gate-font` (set by the gate's wide-font pass). The components that declare them are named in the area requirement files.

Gate CLI options (`bin/caos-shell-gate.mjs`): a subject, `--serve <dir>` (with `--base-path`) or `--url <origin>`, and the required `--expect-brand`; `--routes`, `--workbench`,
`--sizes`, `--themes`, `--langs`, `--case-sample`, `--single-case`, `--idle-ms`, `--settle-ms`, `--text-floor`, `--instrument-min`, `--stage-fill-min`, `--stage-floor`,
`--wide-font-sizes`, `--no-wide-font`, `--out`. Exit 1 on any failure, 2 on misuse (SHG-002). The report is `gate-report.json` plus `shots/`, append-only `captures.jsonl` and `index.html` (SHG-001, SHG-096 to SHG-099). A fresh output is required; prior evidence is never deleted. The [capture evidence contract](features/gate/capture-evidence.md) separates requested traversal state from actual before/after browser observations, records every selected attempt, preserves exclusive PNG bytes/hash and represents failures/skips explicitly. `captureManifest` adds version/path/hash/bytes, completeness and attempted/succeeded/failed/skipped/image totals; existing numeric `captures` counts retained images. Verification precedes the verdict and the report is written last as the completion marker. A complete event ledger can contain failed attempts; `ok` remains false on every required-evidence failure. No power-loss durability or atomic pixel/DOM equivalence is inferred.

The exact-pin rule (ADR-0078 section 5). A product pins the shell exactly, never with a caret, so the build it gated is the build it ships; it moves to a new release only when its owner names
it, bumps the pin, removes the overrides the release makes unnecessary, and passes the gate again ([`docs/08_releasing.md`](../08_releasing.md)).

## Components

One paragraph each; the rows are in the area file.

- Documents (SHD). `DocPage`, `DocSection`, `Cite`, `CitationsProvider`, `DocReferences`, `DocRefsScope`, `Equation`, `Figure`, `Callout`, `FlipCard` and `CardDeck` (0.14.0: a small card that turns, and a row or carousel of cards; the executive view's four flip groups and its animated illustrations). A document route is a prose page whose sections declare
  their citations; the references are one block at the end of the scope that shows them, each once, in order of first appearance (0.11.0). Text blocks take the full column and captions keep a measure.
  See [`features/documents/requirements.md`](features/documents/requirements.md).
- Frame and navigation (SHF). `AppShell`, `STANDARD_ROUTES`, `FocusShell`, `WorkbenchShell`, `Tabs`, `SubTabs`, `TabGroups`, `SurfacePage` (with Focus mode for a view with a stage since 0.16.0, `TabDef.focus`), `BREAKPOINTS`, `useUrlView`, `useOverflowFade` (internal).
  The frame, its three modes, the three route types and every row of links or tabs as one scrolling line. See [`features/frame-and-navigation/requirements.md`](features/frame-and-navigation/requirements.md).
- Workbench (SHW). `WorkbenchLayout`, `CaseWorkbench` (with Focus mode for the App since 0.14.0, through `FocusShell`; the behaviour is `useFocusMode`, shared with `SurfacePage` since 0.16.0), `CaseSelector`, the case model helpers, `VariantBar`, `LaneBadge`, `Stage`, `ViewsRow`, `PanelBoundary`, the visualization loop, `StoryFrame` (step links and pause-aware story controls), `SceneCallouts` (anchored labels), `LinkedViewProvider` (shared scene/panel/cursor state), and the reduced-motion-aware transition and 3D scene helpers. The App route of
  a product about cases: a rail beside an instrument of at most six views, all computed for one state key. See [`features/workbench/requirements.md`](features/workbench/requirements.md).
- Charts (SHC). `UPlotChart` (line, point, log and parity plots, marks and toned reference lines), `BarChart`, and the text kit. Drawings that size their own margins from measured text and declare themselves
  to the gate. See [`features/charts/requirements.md`](features/charts/requirements.md).
- Controls and readouts (SHK). `Knob`, `ChipGroup`, `Readout`, `Gauge`, `Verdict`, `PlotCard`. Registered controls and the values, zones and frames of the rail and the views. A filling card keeps a drawing floor under its note
  (0.11.0). See [`features/controls-and-readouts/requirements.md`](features/controls-and-readouts/requirements.md).
- Numbers and units (SHN). `formatNumber`, `formatTicks`, `useFormat`, `NBSP`, `NOT_AVAILABLE`, `SCIENTIFIC_BELOW`. Every number in the interface language; absent values never read `NaN`. See
  [`features/numbers-and-units/requirements.md`](features/numbers-and-units/requirements.md).
- Theme and language (SHT). Tokens (`SHELL_TOKENS`, `resolveToken`, `useThemeTokens`), the theme and language stores and toggles, `THEME_BOOT_SCRIPT`, the storage keys, `pick`. Both themes at WCAG AA, English by default. See
  [`features/theme-and-language/requirements.md`](features/theme-and-language/requirements.md).
- Architecture modal (SHA). `ArchitectureModal` and `validateArchitectureConfig`. The in-app "how it works" dialog (ADR-0058). See [`features/architecture-modal/requirements.md`](features/architecture-modal/requirements.md).
- The gate (SHG). `caos-shell-gate`, G1 to G21 (G16 flip cards and card decks, G17 animated drawings, G18 Focus mode, 0.14.0, on a surface App too since 0.16.0 (`--app-route`); G19 values whole, 0.15.0; G20 navigation-safe complete artifact reads; G21 showcase story structure and interaction) and the ADR checks, and its self-test. See [`features/gate/requirements.md`](features/gate/requirements.md).

## Degradation and dependency states

How each component behaves without data, with partial data, in error and while loading. Rows marked "gap" have no test yet and are not requirement rows; they are listed in the delegation report.

| State | Behaviour | Requirement |
|---|---|---|
| Value absent or not finite (readout, knob, axis, number) | reads "not available" ("no disponible"), never `NaN` | SHN-001, SHK-002 |
| Tick absent in an axis | an empty label, the others keep one notation | SHN-006 |
| Bar chart value missing | documented as "not available" at the zero line, never a bar of zero; no test yet | gap (BarChart) |
| A view throws while rendering | `PanelBoundary` contains it, names the panel (`data-panel-error`) and shows that the view failed | SHW-014 |
| A view shows data for an earlier selection | overlaid as stale (`data-stale=1`) with a recomputing note | SHW-008 |
| A view is loading | declares `data-state="loading"` until ready; the gate waits for that, never for the network, and fails a state that never settles | SHW-029 |
| Stage without a size | children are not rendered; `data-drawn=0` | SHW-013 |
| Chart before it is drawn | declares `data-drawn=0` and shows a hint at rest | SHC-001 |
| Bar chart before its box has a width | draws nothing, `data-drawn=0` | SHC-025 |
| Chart with no data and no level | `rangeWithLevels` gives no range; with levels alone it takes them | SHC-014 |
| Log axis below the uPlot tick table | ticks at powers of ten, at most eight; draws without error | SHC-022, SHC-023 |
| Reference line outside a given `y.range` | not drawn; a mark outside the x range is not drawn | SHC-021 (marks); `yMarks` outside `y.range`: gap |
| Section cites nothing | must state a `noRefsReason`; no references block renders when every section gives one | SHD-001, SHD-006 |
| Citation without DOI or URL, duplicate id, unknown `Cite` | reported by name | SHD-016 |
| Equation without a caption | reported | SHD-015 |
| More than six peer tabs or groups | `Tabs` reports; `CaseWorkbench` refuses | SHF-017, SHW-004 |
| Architecture configuration invalid | `validateArchitectureConfig` lists each problem | SHA-003 |
| View named in `?view=` that the route lacks | ignored; the first view opens | SHF-022 |
| Case with no category or no kind | groups under the empty key; defaults to synthetic | SHW-017, SHW-015 |
| Pending lane (replay, offline) | the lane badge states it in the interface language | SHW-011 |
| Private product | no source link in the header or footer | SHF-008 |
| Hidden browser tab | the viz loop halts its frames and keeps its intent | SHW-026 |
| uPlot or Playwright not installed | both are optional peers: the main entry works without them; the `/chart` entry and the gate need them; no test exercises their absence | gap |

## Verification

Three layers plus the gate on products.

- Unit and contract tests, `npm test`: `node --import tsx --test "test/**/*.test.ts" "test/**/*.test.tsx"`. They render components to static markup, read the stylesheets (the layout, token and
  reserved-class contracts are held by parsing `styles.css`), and compute colour contrast. Seconds, no browser. Run in CI.
- Browser tests, `npm run test:browser`: `node --import tsx --test "e2e/**/*.test.ts"`. Playwright Chromium builds a small page per test with esbuild and measures boxes, pixels, focus and
  pointer behaviour. Run in CI.
- The gate self-test, `npm run test:gate` (G15): `test/gate-selftest.mjs` builds the fixture product `test/gate-fixture`, runs the gate on it clean in the full matrix, and once per plant in `PLANTS`
  (one per check and per distinct trap); the check that owns the plant must fail with its own message. A check without a plant is a check that can agree with a broken app. Run in CI.
- The gate on products: `caos-shell-gate` run by each product against its build and its deployed origin.

Rule of change: a change starts with its requirement row (the behaviour in EARS form, naming the test that will verify it), then a failing test (red, for a gate check a plant that must fail), then the code (green), then
the CHANGELOG entry and the version. `scripts/check_sdd.py` (CI) fails a row whose named test does not exist, so a row cannot be written for a test that was never made. The CI budget is cheap checks only,
trunk-only triggers (ADR-0074, `scripts/check_ci_budget.py`).

## Versions and adoption

Versions are `X.XX.XXX` in `VERSION` (ADR-0068) with the semver form in `package.json` and on npm (0.19.009 is 0.19.9);
the top CHANGELOG entry and the tag `vX.XX.XXX` agree with them (`scripts/check_version_coherence.py`), and the package
carries `VERSION` and the CHANGELOG so the npm page shows both spellings ([`docs/09_versions.md`](../09_versions.md),
SHR-001 to SHR-004). A fix is a patch; a new primitive, a new check or a changed default is a minor version.
`.github/workflows/publish-npm.yml` would publish on a GitHub release through Trusted Publishing but has never published
(no Trusted Publisher is configured), so releases are published with the owner's direct-publish token from a clean
clone of the tag ([`docs/08_releasing.md`](../08_releasing.md)). Products pin the shell exactly and adopt a release
when their owner names it (ADR-0078 section 5): bump the pin, remove the overrides the CHANGELOG entry says are
unnecessary, and pass the gate again. The CHANGELOG's latest entry is the release this document describes.

Version 0.20.000 adds the shared showcase primitives and a measured G21 story gate for ADR-0082. G21 verifies route and
story structure, callout provenance and geometry, reciprocal linked selection, shared cursor scrubbing, keyboard and
playback behavior, reduced motion, transition settling, mobile layout, LCP, frame rate and interaction latency. The
product still owns the truth and provenance of every scientific value and the suitability of its domain views.

Version 0.21.000 adds shell-owned immersive route framing and a bounded desktop rail-width API. A filled plot with a
stage and marked plot control now shares height through the shell's PlotCard rules; products remove local reserved-class overrides.

Version 0.22.000 keeps the six-step story navigator on one reachable row at phone, tablet and desktop widths. It also
adds explicit compact tab-row density to `Tabs` and `CaseWorkbench`; the default comfortable density
preserves the previous spacing, labels, keyboard semantics and overflow behavior.

## Risks

From the CHANGELOG's known shell defects and the docs; each has the requirement or gate that holds the mitigation.

| Risk | Mitigation |
|---|---|
| Reading-width caps left a wide page's text at the left (before 0.11.0) | text blocks take the full column; captions keep a measure: SHD-009, SHD-010 |
| A references row per section duplicated citations (before 0.11.0) | one block per scope, each citation once; the gate fails a block that is not last or missing: SHD-002, SHD-019, SHD-018 |
| A tab row that shrinks under a tall panel cuts its tabs (known defect 16) | `flex: none` on every row: SHF-018; G5 plant `shrunk-tabs` |
| `overflow-x: hidden` made body a scroll container and stopped sticky (known defect 26) | `overflow-x: clip`: SHF-015 |
| A vertical sub-tab list scrolling out of view (known defect 24) | sticky list, G12: SHF-019 |
| A log axis below uPlot's tick table threw and was never drawn (known defect 31) | `logDecades`, `LOG_TABLE_FLOOR`: SHC-022, SHC-023 |
| A magnitude below 1e-4 rendered as a row of zeros (known defect 15); 1e-4 as a percent of 1e-6 fell a hair under it (known defect 32); a year read 2,021 (known defect 30) | SHN-002, SHN-004, SHN-005 |
| Repeated tick labels on an integer axis (known defect 21) | SHC-003, G6 plant `repeat-ticks` |
| Fixed margins cut labels in wider Linux fonts and in Spanish (Fragmenta 0.05.000) | measured text, wide-font pass: SHC-024, SHC-027 |
| A filling card's note starved its drawing (0.11.0) | note capped at 35 percent, G6 stage floor: SHK-009, SHK-012, SHG-008 |
| Faint text under WCAG AA in the light and dark themes (0.7) | SHT-003, G13 plant `low-contrast` |
| Lucide 1.x removed an export the shell used, breaking consumer builds (0.06.006) | SHT-006 |
| A gate check that can agree with a broken app | one plant per check: SHG-007; the count in `docs/07_gate.md` is kept equal to `PLANTS` (95 at 0.11.0) |
| A behaviour documented but never tested (see the gaps list in the report) | the gaps are not requirement rows; each gets a row when its test exists, tests first |
| The npm Trusted Publisher is not configured and direct-publish tokens stop in January 2027 ([`docs/08_releasing.md`](../08_releasing.md)) | the owner's switch on the package page; not verifiable from this repository |

## ADR fit

Each ADR below is read from the private management repository (`conventions/architecture/`); what is bound in the shell is stated from the shell's own sources.

| ADR | Subject | What it binds in the shell, and where |
|---|---|---|
| ADR-0011 | English-default i18n | English is the default language, with no auto-detection of `navigator.language` (`src/lib/lang.ts`); `pick` falls back to English (`src/lib/text.ts`); `THEME_BOOT_SCRIPT` sets `<html lang>` (SHT-007, SHT-008) |
| ADR-0012 | Light and dark theming | both themes defined by tokens on `data-theme`, set before the first frame, persisted under the storage keys (`src/lib/theme.ts`, `src/lib/keys.ts`; SHT-003, SHT-007) |
| ADR-0016 | Web-app shell and content depth | the frame, the footer provenance and honesty, and the App route owned by the shell (ADR-0016 section 9); SHF-001 to SHF-011, SHW-001 to SHW-005 |
| ADR-0017 | The frontend bar (quantified, enforceable) | the document structure: equation captions, references once at the end, bibliography off the section; SHD-001 to SHD-008, SHD-015 to SHD-019; gate check ADR-0017.4 (SHG-009) |
| ADR-0058 | In-app architecture modal | `ArchitectureModal` and its validation of five tabs, inline SVG, tokens and both languages; SHA-001 to SHA-004 |
| ADR-0065 | Repository community standards and honest badges | the repository's health files (`LICENSE`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`) and README badges; no requirement row binds it, it is a repository rule |
| ADR-0067 | No em-dash, no emoji | `scripts/check_content_standards.py` in CI; the new documents and requirement files carry none |
| ADR-0068 | Versioning and release discipline | display version `X.XX.XXX`, `scripts/check_version_coherence.py`; `AppShell` reports a version not in that form (`src/shell/AppShell.tsx`); SHF-010 |
| ADR-0071 | Sized containers, no incidental scrolling, bounded navigation depth | the route as the viewport, one line per row, at most six peers, rail sections, an instrument of at least half the viewport; SHF-002 to SHF-005, SHF-016 to SHF-021, SHW-002, SHW-004, SHC-026; gate G5, G6 |
| ADR-0074 | CI and CD budget, no training | `scripts/check_ci_budget.py` and the trunk-only, timeout-per-job workflow `.github/workflows/ci.yml` |
| ADR-0075 | Software design document before development | this document and the nine requirement files; every row names its test; `scripts/check_sdd.py` in CI |
| ADR-0078 | Rules live in the base | the shell owns every pixel rule; products pin exactly and adopt per section 5; a gap is fixed here first (section 3); the reserved-class list and the gate carry the rules to products |

UNVERIFIED: ADR-0065 is named in the brief's ADR list, but nothing in the shell's code or tests names it; the row above reads the ADR's title in the management repository and states the repository files it concerns, not a verified binding.

Version 0.23.000 adds a bounded `StoryFrame.mobileStageMinHeight` option for mobile stories whose interactive drawing needs more room. The option accepts integer CSS-pixel values from 300 through 900, defaults to 300, and keeps the evidence panel after the stage in normal document flow.

Version 0.23.001 fixes the gate's document walk (`G.readDocument`, known defect 55, issue 196): its budget scales with the document (the samples of every visited scrollport's grid, 30 seconds plus 500 ms per granted sample, under the absolute ceilings of 20,000 samples and 15 minutes) instead of a fixed 600 samples and 30 seconds, and a comma right after an inline KaTeX subscript is hit-tested through the math's non-painting struts. The gate report lists every walked state's cost (`docWalks`). No product change; CEFOP_DinHot, pinned at 0.19.6 for this defect, can move.

Version 0.23.002 keeps the StoryFrame step row at its natural height under a panel taller than the layout (`.caos-story-stepper` is `flex: none`; known defect 57, SHW-058). No product change.

Version 0.24.000 fixes four defects that an ADR-0082 review of CAOS_ChancaDEM found. A `SceneCallouts` card shows its state as a word in the page language with a glyph of its own shape (`data-callout-state-label`; en normal, warning, alarm, selected, inactive; es normal, aviso, alarma, seleccionado, inactivo), the border colour kept (known defect 58, SHW-059); its eyebrow wraps instead of ending in an ellipsis. G21 runs its callout checks (value, unit, provenance, the state label, the own anchor clear, no overlap, inside the stage, one leader each, no horizontal overflow) at every size, theme and language of the gate matrix, the interaction and performance checks staying at the primary size; the report lists the measured contexts (`storyContexts`) (known defect 59, SHG-090, SHG-091). The layer measures its cards and lays them out on their real heights; `layoutCalloutHeader` takes the measured heights, reads the cards in anchor x order, takes the slot order with the fewest crossing leaders (the anchor order winning every tie), and the header placement sets `--caos-callout-band` and calls `onLayout({ bandHeight })` (known defect 60, SHW-060, SHW-061). The phone story stepper shows every verb whole and keeps the active step inside its row (SHW-062). A product reads `--caos-callout-band` or `onLayout` instead of a nominal band.

Version 0.25.000 adds `VariantBar` `layout: 'select'`, one select with the shell's display (`SelectDisplay`, shared with `CaseSelector`) for a long or long-named variant choice, so the rail keeps its height (ADR-0071 rule 7, #207, known defect 61), and makes a chart's readout and cursor ignore the pointer events the browser re-dispatches when the page scrolls under a resting pointer, so the document walk sees a settled document (#208, known defect 62). Found by CEFOP_DinHot's full gate. Chips mode and every other output are unchanged.

Version 0.25.000 closes two gaps that CEFOP_DinHot's full gate found on 0.23.2. `VariantBar` takes `layout?: 'chips' | 'select'` (default `'chips'`, unchanged): `'select'` draws the variants as one native select with the shell's display, now the shared `SelectDisplay` that the case select uses too, with the active label whole, the count, the lane badge, the note and `data-control="variant"` kept, for a long or long-named list (known defect 61, SHW-063, ADR-0071 rule 7). A `UPlotChart` changes its cursor and readout only on a real pointer move, an enter or a leave by moving, or the keyboard: the browser's re-dispatch of the pointer position after a scroll under a resting pointer, and the leave it sends when the scroll takes the plot away, are stopped before uPlot reads them (a held leave is applied at the next real move), so the gate's document walk reads a settled page (known defect 62, SHC-103, ADR-0017.2). A product with a long variant list sets `layout: 'select'`; nothing else changes.

Version 0.26.000 fixes eight open known defects of 0.25.0 and adds a vsync tolerance to G21's frame-rate floor, each with a test that fails on 0.25.0. A filling `PlotCard` keeps its header at its natural height when its content overflows the card (known defect 63, SHW-064). A `marks` entry that moves is drawn on the same uPlot instance, so the keyboard crosshair and its readout survive a mark that moves every frame (known defect 64, SHC-104). The header `SceneCallouts` band is reported only for a settled layout, every card measured at the width it is drawn with and the layout held for one frame; `--caos-callout-band` holds the last settled band and is unset before the first (known defect 65, SHW-065). A `CardDeck` whose cards all fit declares a row, so the document walk reads it (known defect 66, SHG-092). A scene callout draws its value on its own row under the eyebrow (known defect 67, SHW-066). G18 judges a covered Focus control on its box cut by the clip of its overflow ancestors (known defect 50, SHG-093). A time axis reads its epochs in `x.timeZone`, `'UTC'` by default, so a document day passed as UTC midnight reads as that day west of UTC (known defect 43, SHC-105); `'local'` keeps the reader's time zone. `formatNumber` keeps one `Intl.NumberFormat` per locale and options, its text unchanged (known defect 68, SHN-010). G21 judges the story's 30 fps floor as a fifth-percentile frame interval of at most 1000/30 + 1 ms, because frame intervals are quantised to the display's vsync (SHG-094). G20 starts its keyboard check at Home (#217). The browser suite runs one file at a time. Products drop their hold of the callout band, may write long eyebrows again, and pass UTC days to a time axis (or set `'local'`).

Version 0.26.001 fixes two open known defects of 0.26.0, each with a test that fails on 0.26.0. The readout of `UPlotChart` and `BarChart` wraps instead of cutting its text with an ellipsis, so a chart narrower than its text (the Spanish hint at rest is 345 px wide, a `PlotCard`'s plot body 329 px at 390 px) is read whole and counted by the document walk; at one width, language and zoom the readout keeps the tallest height it reached, so a filling chart's plot keeps its height under the pointer (known defect 45, SHC-106). The gate launches Chromium with no proxy when its target is on the loopback, so proxy auto-detection no longer holds each browser context about 21 s (known defect 69, SHG-095). No product change.

Version 0.26.002 fixes a defect of 0.26.001, with a test that fails on 0.26.001: a `UPlotChart` rebuilt while the keyboard stands on a point (a filling chart whose readout grew, or a resize, a theme or a language change) puts the crosshair and its reading back on that point (known defect 70, SHC-107). The browser test suite launches Chromium with no proxy. No product change.

Version 0.26.003 adds an opt-in Focus control disclosure (SHF-041/042), measures Stage layout dimensions independently of transient transforms (SHW-067), and hides callouts until their first positive stage measurement (SHW-068/069). A CaseWorkbench may supply a visualization-only Focus stage while retaining its App group and sub-view (SHW-070). The default docked Focus and Surface behavior remains supported. Requirements, independent controls and adoption guidance are recorded with the corresponding features.

Version 0.26.004 adds the explicit unquantified executive cause state (SHD-089 to SHD-092). Schema 2.1.0 accepts null only with a substantive bilingual evidence note, prints no invented numeric share and keeps existing numeric documents valid. The semantic validator, rendered field markers and measured gate apply the same note rules. Exact-pin adoption and the complete installed-package gate remain required.

Version 0.26.008 corrects four readings of the measured gate (SHG-118 to SHG-121), each with a test that fails on 0.26.7: a view taller than the screen is brought in by its start, the shape of the story is judged in every language of the run, a control is hit-tested inside the shape it paints, and a click the browser reports no timing entry for is judged by the frame the gate saw. No component, style or runtime export changes.

### Pending issue 259: mobile PlotCard region containment

The proposed SHW-075 correction preserves the published mobile body-height clamp but prevents the containing filling figure from shrinking below its complete regions; tall figures use the existing parent scroll owner. SHG-101 adds measured direct-region containment so a large body outside a smaller figure cannot evade G6. Actual released-component browser RED/GREEN, positive normal-flow compatibility and the existing full browser/gate suites remain required. This design checkpoint assigns no release version and does not modify the other active release reservation.

### Issue 269: component-fixture resource qualification

The generic/raw-stylesheet component fixtures serve the installed locked KaTeX stylesheet and font bytes with correct MIME instead of an HTML resource fallback. The approved technical design is in `features/release/fixture-resources-design.md`: one finite known-resource helper, explicit resource refusal with supported SPA navigation retained, loaded FontFace evidence and meaningful old/new plus missing/wrong-MIME controls. SHR-006 binds the actual private HTTP/browser test files. All existing font/layout thresholds, source primitives and the current release reservation remain unchanged. This resource-fidelity correction is independent of the unestablished navigation-timeout cause; plain final qualification and packed-consumer acceptance remain required.

### Issue 272: component-fixture failure ownership

SHR-008 adds private component-fixture ownership protection and bounded failure metadata, described in `features/release/fixture-lifecycle-design.md`. Returned handles remain owned through initialization and paired acquisition. A failure retains its exact identity while every known open page receives one close attempt under a shared 2000 ms administrative wait deadline. A creation that fails before returning a handle is unobservable, not a detected unowned-page count. Pending/rejected closure remains explicit. Optional observer/getter/subscription/sink failures cannot remove a known cleanup obligation or replace the primary error.

Successful constructor/options, operation deadlines, assertions, matrices and close order remain unchanged. Passive metadata uses finite public-fixture categories without payloads, headers or arbitrary error text. This correction neither establishes nor claims to fix the first navigation-timeout cause. Full plain qualification, gate self-test and exact packed/installed consumer acceptance remain required.

SHR-008 final metadata follows idempotent observation disposal and final local-state/clock reads. Observer cleanup loss, incomplete page-closure evidence and clock loss remain distinct; none is a proved page leak. Clock saturation/failure is explicit and requested administrative wait remains finite within [0,2000] ms. Success retains its result and failure-only output without an observer-disposal-completeness claim. The named unit groups cover faulted clocks, teardown ordering and diagnostic-sink loss; full browser/consumer qualification remains required.

SHR-008 retains chronological newest256 evidence using fixed circular slots and fresh event objects, with exact dropped counts and separate bounded snapshots. Frozen primitive classification tables/nonglobal regex preserve WHATWG URL and exact privacy/category semantics. The multiple-wrap FIFO unit and actual corrected-baseline/reference equivalence are separate from the still-required fresh-source performance qualification; no latency cure is inferred from this candidate.

### Coherent 0.26.005 integration: transport and all-context callouts

SHG-110 to SHG-112 bind three original-request native browser controls: complete no-store EOF, valid-JSON declared-length truncation and explicit abort. The development toolchain pins Playwright 1.66.0 with its official Chromium manifest; package license metadata matches the unchanged Apache-2.0 LICENSE. These controls address the separately evidenced transport issue 268 and do not establish the cause of navigation issue 255.

SHG-100 requires three visible anchored callouts in every G21 story matrix context. The Spanish overlap fixture now measures genuine overlap; the separate hidden-Spanish plant retains the inconsistent-width failure. All original controls and deadlines remain. The combined source, full G15, packed-template and exact published-package adoption gates are pending new retained results; historical branch results are not combined-candidate acceptance.

The native transport test uses an explicit Node24 declaration provider rather than incidental ambient types. The selected @types/node 24.19.5 requires TypeScript 5.6 or newer; the locked compiler is 5.9.3. Its MIT-licensed undici-types dependency is locked at 7.24.6 within the official declared range. These are development-only declarations, not executable Node upgrades or an assertion that declaration and Node patch numbers identify the same release. The actually used HTTP/assert/crypto/test/Buffer/process/module APIs are documented for the selected local Node 24.14.1. Full strict-source, native type, build, unit and browser qualification remains required on the successor; the prior missing-declaration failure is retained.

Strict test-graph typing: [requirements](features/strict-typing/requirements.md), [design](features/strict-typing/design.md) and [validation](features/strict-typing/validation.md). Static compilation is distinct from behavioral and release acceptance.
