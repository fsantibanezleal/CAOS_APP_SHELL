/** Compile-only public contracts. This file is outside every runtime test glob. */
import { readJsonArtifact, type ArtifactResponse } from '../../gate/artifacts.mjs';
import { decodePng, paintedBox, unionArea } from '../../gate/png.mjs';
import { servePages } from '../../gate/serve.mjs';
import { isLoopback, launchOptions } from '../../gate/launch.mjs';
import { installLib } from '../../gate/inpage.mjs';
import { runGate, DEFAULTS, captureIndex, type GateReport } from '../../gate/run.mjs';
import { createCaptureRecorder, CaptureEvidenceError, writeCaptureCompletion, type CaptureIdentity, type CaptureRequested } from '../../gate/captures.mjs';
import { EXEC_FLOORS, DOC_ROUTES, PAGES, failedRules, describeRule, docFloorFailures, executiveFailures, mergeSections, analyseSvgAnimation, animationFailures, type DocPageFacts } from '../../gate/areas.mjs';
import { buildFixture, makePlant, ROUTES } from '../gate-fixture/build.mjs';
import { gateTestConcurrency, gateTestGroupConcurrency, gateTestWorkRoot } from '../gate-selftest-options.mjs';
import { useWorkbenchState } from '../../src/workbench/state';

/** Values enter only through typed parameters; the compiler never runs this function. */
export async function publicContracts(response: ArtifactResponse, bytes: Buffer, requested: CaptureRequested, identity: CaptureIdentity, facts: DocPageFacts, report: GateReport, unvalidated: unknown) {
  const artifact = await readJsonArtifact(response);
  const verified: boolean = artifact.ok;
  if (!artifact.ok) { const reason: string = artifact.error; void reason; }
  // @ts-expect-error Artifact verification is a boolean verdict, never arbitrary JSON data.
  const wrongVerdict: string = artifact.ok;
  // @ts-expect-error Unknown JSON is not validated by a declaration.
  const unknownTitle: string = unvalidated.title;
  // @ts-expect-error The real response text capability is asynchronous.
  readJsonArtifact({ url: () => '/', status: () => 200, request: () => ({ allHeaders: async () => ({}) }), text: () => 'body' });
  const image = decodePng(bytes);
  const extent = paintedBox(image, { x: 0, y: 0, w: 4, h: 4 });
  if (extent) { const painted: number = extent.painted; void painted; }
  // @ts-expect-error Blank and tiny image regions really return null.
  const nullableExtent: number = extent.painted;
  // @ts-expect-error Pixel regions require w/h, not DOM width/height.
  paintedBox(image, { x: 0, y: 0, width: 4, height: 4 });
  const area: number = unionArea([{ x: 0, y: 0, w: 4, h: 4 }], 4, 4);
  const server = await servePages('/owned', '/', 0, { spaFallback: true });
  const closed: Promise<void> = server.close();
  // @ts-expect-error Server close completion is asynchronous and does not return a string.
  const wrongClose: string = server.close();
  const local: boolean = isLoopback('http://127.0.0.1/');
  const launchArgs: string[] | undefined = launchOptions('http://127.0.0.1/').args;
  // @ts-expect-error The launch boundary requires a URL string.
  launchOptions(7);
  const installed: void = installLib();
  // @ts-expect-error installLib mutates its page Window and returns no library object.
  const returnedLibrary: { cards(): unknown } = installLib();
  const built: Promise<void> = buildFixture('/owned');
  const plantDir: string = makePlant('/owned/clean', '/owned/plant', 'showcase-hidden-es');
  ROUTES.push('typed-consumer-route');
  // @ts-expect-error Fixture output paths are strings.
  buildFixture(7);
  const cap: number | undefined = gateTestConcurrency(undefined);
  // @ts-expect-error Optional parsing can return undefined; it is not a guaranteed number.
  const forcedCap: number = gateTestConcurrency('1');
  const group: number = gateTestGroupConcurrency(unvalidated, 3);
  const work: string = gateTestWorkRoot('/owned');
  // @ts-expect-error Environment text is a string or absent, not a numeric scheduling cap.
  gateTestConcurrency(2);
  const run: Promise<GateReport> = runGate({ expectBrand: 'Typed subject', serve: '/owned', out: '/owned/out', idleMs: DEFAULTS.idleMs });
  const ok: boolean = report.ok;
  // @ts-expect-error Gate verdict is boolean.
  const wrongGateVerdict: string = report.ok;
  // @ts-expect-error A supported gate call must identify its subject.
  runGate({ serve: '/owned' });
  // @ts-expect-error A supported gate call must identify a target.
  runGate({ expectBrand: 'Typed subject' });
  // @ts-expect-error This is not a supported gate option.
  runGate({ expectBrand: 'Typed subject', serve: '/owned', bypassFailures: true });
  const recorder = createCaptureRecorder({ out: '/owned', onFailure(location, message) { const route: string = location.route; const reason: string = message; void [route, reason]; } });
  const record = await recorder.capture({ requested, observe: async () => identity, screenshot: async () => bytes });
  if (record.image) { const digest: string = record.image.sha256; void digest; }
  // @ts-expect-error Failed and skipped captures can have no image.
  const requiredImage: string = record.image.sha256;
  // @ts-expect-error Additional observed metadata remains unknown until checked.
  const assertedExtra: string = identity.unvalidatedExtra;
  const completion = recorder.finalize();
  const complete: boolean = completion.reference.complete;
  const html: string = captureIndex(report, [], completion.records);
  writeCaptureCompletion('/owned', report, html);
  const cause: Error = new CaptureEvidenceError('typed failure', unvalidated);
  const failures: string[] = failedRules({ dense: 1 }, { dense: 2 });
  const description: string = describeRule({ equations: 1 });
  // @ts-expect-error Unknown rule names have no corresponding measured rule.
  failedRules({ dense: 1 }, { inventedRule: 2 });
  const bounds: [number, number] = EXEC_FLOORS.headline_figures;
  // @ts-expect-error An executive floor is the actual min/max tuple.
  const scalarFloor: number = EXEC_FLOORS.headline_figures;
  const docFailures = docFloorFailures({ route: '/introduction', lang: 'en', states: [facts], expectedTopics: 1 });
  const execFailures: string[] = executiveFailures([{ count: 0 }, null, undefined], 'en');
  const merged = mergeSections([{ dense: 1, denseKeys: ['first'] }, { dense: 2, denseKeys: ['second'] }]);
  const numericCount: number = merged.dense;
  const keys: string[] = merged.denseKeys;
  DOC_ROUTES.push('/benchmark');
  const pageName: string = PAGES[DOC_ROUTES[0]].name;
  const animation = analyseSvgAnimation(unvalidated);
  const seconds: number = animation.seconds;
  const animationProblems: string[] = animationFailures(animation, 'typed illustration');
  const selected = useWorkbenchState();
  if (selected) { const key: string = selected.stateKey; void key; }
  // @ts-expect-error Outside a provider the public hook really returns null.
  const requiredStateKey: string = selected.stateKey;
  void [verified, wrongVerdict, unknownTitle, nullableExtent, area, closed, wrongClose, local, launchArgs, installed, returnedLibrary, built, plantDir, cap, forcedCap, group, work, run, ok, wrongGateVerdict, requiredImage, assertedExtra, complete, cause, failures, description, bounds, scalarFloor, docFailures, execFailures, numericCount, keys, pageName, seconds, animationProblems, requiredStateKey];
}
