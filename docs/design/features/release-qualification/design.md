# Design: complete G15 coverage within the release budget

Issue #278. Selected design before tests/runtime changes. The existing browser job runs on any manual dispatch and allows75 minutes. One real run was cancelled before all cases completed. The complete local source has247 planted cases,20 legitimate cases and16 other cases. These are inspected current counts, never fixed future acceptance totals: the catalog must include every additional case in the coordinated final release.

## Requirements and alternatives

The job ceiling is30 minutes. Cheap validation remains on develop/main; browser qualification is once per release after complete local validation. Repeating the failed task run, raising75 minutes, deleting tests, clipping test deadlines, treating local Windows results as Ubuntu evidence or dividing serial cost by an assumed concurrency factor are rejected. Node's file-based test sharding cannot partition a single-file suite; name filtering that creates unaccounted skips cannot prove coverage.

The selected mechanism is a source-derived complete case registry, explicit deterministic assignment, actual execution receipts and a fail-closed release aggregate. Existing callbacks remain the scientific/visual oracles. This refactors scheduling and evidence, not browser checks or their floors. Existing #263/#264 owns0.26.005; #254 owns the coordinated scheduling helper. This feature neither allocates a competing version nor replaces another session's branch.

## Case registry and compatibility

Move registration behind a pure declaration boundary. A case descriptor has stable ID, group, original Node test name, timeout, callback identity, effective option/matrix identity and needed group setup/cleanup. Plant and legitimate IDs retain their original IDs with explicit group prefixes; standalone and document cases receive explicit stable IDs. A complete catalog is available without building a fixture, starting a server or launching a browser. Registration must finish and the selected assignment validate before any before-hook work executes.

Keep the original case callback bodies and their helpers intact. Full source closure hashes bind assertions outside a callback as well as callback text; closure captures such as the actual plant descriptor are serialized with RegExp source/flags and complete option values. Default matrices are bound from their actual implementation rather than a copied claim. A changed callback, descriptor, helper, fixture, default or lock invalidates an earlier catalog/measurement/assignment tuple. Count alone never establishes equality. Independent diff review and meaningful registration controls check that refactoring did not lose assertions or hooks.

The normal `npm run test:gate` path registers all cases with the existing grouping. Sharded invocation selects a declared nonempty subset and registers each exactly once with its needed original hooks, without skip flags or test-name patterns. The global clean fixture and selected document fixture setup remain complete; their build cost is measured per shard. Servers and per-case paths remain distinct and cleanup remains joined. A bounded pilot uses the same selector and original cases but emits explicitly nonrelease evidence; it can never satisfy complete release coverage.

The retained original Windows source is66,275 bytes with578 CRLF and578 total LF characters, SHA-256 `54c0ffc857aa25cf05c2101a279b5b2e75acedc7715f8a048910d02d5a324bf8`. Earlier reports'582-line assertion is historical and is not rewritten. Its discovered283 leaf cases, three groups/hooks,284 gate expressions and two CLI expressions are observations for those bytes, not future count constants. The clean-surface/default-negative and live-control positive/negative two-gate cases and the two-child CLI case remain atomic. Original per-case timeouts and every assertion remain unchanged.

## Exact public implementation scope

| Path | Selected responsibility |
|---|---|
| `test/gate-selftest-cases.mjs` | Pure declaration factory containing original descriptor/helper/callback/hook source, injected execution ports and original shared lexical state; no fixture/build/server/browser imports or work |
| `test/gate-selftest-catalog.mjs` | Complete bounded source/lexical/option/capture catalog using the actual verified TypeScript reader, without executing callbacks/hooks |
| `test/release-qualification.mjs` | Stdlib strict canonical metadata/identity/assignment/selection functions; actual producer/solver/aggregate gates remain separate implementation work |
| `test/gate-selftest.mjs` | Thin real Node registration adapter: validate before execution imports or real hook attachment, then register original names/options/functions from the same declaration instance |
| `test/gate-selftest-options.mjs` | Exact coordinated owner helper, integrated with its owner; no competing scheduler or package version |
| `test/releaseQualification.test.ts` | Genuine behavior RED, complete substantive preservation/refusal/selection controls and later receipt/layout/provider controls; preserve existing timeout assertions |
| `gate/cli-options.mjs` | One pure `parseGateCliOptions(argv)` containing the actual current FLAGS/args/Number/options/undefined-deletion logic |
| `bin/caos-shell-gate.mjs` | Consume that same parser once on `process.argv.slice(2)` before the unchanged runGate try/catch; retain stdout/stderr/waiver/exit behavior |

No fixture, default matrix, gate oracle, timeout, package/lock/version or reserved-class edit is admitted by this scope. Later producer/solver/aggregate/workflow/publication code must be reviewed and finalized under its own tasks before reusable measurements.

### Lexical, statement and CLI preservation

The declaration instance captures actual per-iteration `p` object references and document `[id, css]` bindings. Metadata serializes every field and RegExp source/flags, while execution retains the source-created objects/RegExp instances and mutable shared state. Same-reference callback/hook registration is checked within that instance; a same-text function from another instance refuses. The global clean before-hook remains for any selected case; the document before-hook and five callbacks share the original `documentSite`; plant callbacks and original joined after-hook share the same `servers` array. Canonicalization must not deep-freeze or replace those execution objects.

Use the existing locked TypeScript reader. Before parsing, the trusted fresh Node boundary verifies the actually resolved module inside the image dependency root, package/version/raw bytes and independent lock/archive/install profile. No lock-only/caller digest, earlier foreign module cache, undeclared loader hook or original-checkout dependency supplies that observation. Hash/stat before and after use under exclusive ownership; drift refuses. Reader JS has a separate16MiB administrative bound. Parse diagnostics, missing nodes or unsupported SyntaxKinds refuse; no eval/new Function, callback execution, handwritten general parser or fallback table is permitted.

Interpret only controlled string/numeric/Boolean/null/undefined literals, declared lexical identifiers, own data-property reads on approved captured plain literals, object/array literals and left-to-right spreads, parentheses, nullish/conditional forms, the exact SPA equality summary, templates and pure joins over typed path segments. Reassignment, ambiguous shadowing, getters/proxies, computed calls/properties, import/require, arbitrary/aliased calls, unknown bindings or unsupported branches refuse interpreted metadata. Bound aggregate callback/hook source to8MiB, AST nodes to262,144, traversal depth64 and lexical bindings8,192 using iterative accounting. These are refusal bounds, not RSS/latency guarantees.

| Actual statement/binding | Required source-derived summary |
|---|---|
| PLANTS/LEGIT loops and document pairs | Actual array element/object and per-iteration lexical scope, with complete descriptor/RegExp identity; no ID-only clone or source-name guess |
| `const dir/hidden = makePlant(...)` | Derive typed owned return path from the actual second argument and actual helper's outer `return plantDir` relation; changed return/branch/callee refuses without calling the helper |
| `const target = p.server === 'spa' ? await serveSpa(dir) : null` | Interpret exact condition/callee/argument and supported absent/spa descriptor; derive null or an internally owned ephemeral resource, never seed an assumed target |
| `target.url`, `servers` and close | Bind unchanged helper's same createServer handle, port0/127.0.0.1 listen, returned URL and close closure; execution pushes that actual target to the same array later closed by the original after-hook |
| Direct `await runGate(objectExpression)` | One ordered slot per accounted direct call, including every multi-call case; results remain opaque and are never fake-discovered successes |
| Direct `spawnSync(process.execPath, argv, encoding)` | Preserve actual two CLI calls, Node/bin roles, argv/encoding/status/stdout/stderr assertions, using the one shared CLI parser without launching a child for discovery |
| root/work/clean/documentSite/plant/output/bin | Typed roles derived from actual image module/path/helper/scratch relations; route strings stay strings and are never path-substring replacements |
| DEFAULTS/QUICK/SURF/SHOWCASE/BRAND/p.opts | Actual values and exact spread override order, then actual `{...DEFAULTS,...o}`; no duplicated defaults/options table |

Every execution-port identifier/call site must be accounted for. An opaque assertion/plugin body does not excuse an alias, hidden second call or conditional invocation count the grammar cannot prove. Original oracle/assertion/fs/DOM/plugin/result-inspection/cleanup bodies remain byte-identical opaque source, hashed without evaluation for discovery. Only registration plumbing and the separately admitted actual CLI parser extraction change. Keep all284 direct gate/two CLI source expressions and all per-call options/assertions atomic; an early failure preventing a later expected call is incomplete/failure.

Tagged metadata distinguishes string, finite number, Boolean, null, explicit undefined, array, ordered object, RegExp(source,flags), internally derived owned path(role,segments) and owned URL(resource role). Absent is distinct from present undefined. Direct gate spreads preserve present undefined; CLI first deletes only undefined options. Preserve false and empty workbench, canonicalizing key order only after actual spreading while separately retaining source-expression identity. No arbitrary JSON object impersonates an internal path/URL role.

The numeric members of this closed value-IR are exactly `{kind:"number",value:N}` for safe integers with `!Object.is(N,-0)`, or `{kind:"float64",hex:H}` where H is exactly16 lowercase hexadecimal characters (eight big-endian IEEE-754 bytes). A decoded float64 must be finite and either noninteger or negative zero; reject NaN/Infinity, unsafe integer values, ordinary safe-integer aliases, uppercase/wrong-length/nonhex strings, accessors and missing/extra fields. For example0.6 is `3fe3333333333333`,0.3 is `3fd3333333333333` and negative zero is `8000000000000000`. A source literal object shaped `{kind:"float64",hex:"3fe3333333333333"}` is encoded under the separate `{kind:"object",entries:[...]}` member with its fields individually tagged, so it cannot collide with a numeric tag. Tags describe source values only and are never rehydrated into execution options. Actual captured option values/references remain unchanged. General canonical JSON numbers, including carrier/index/assignment/profile/cost numbers, remain safe integers excluding negative zero; the hexadecimal metadata strings do not relax their domains.

The shared CLI parser preserves case-sensitive FLAGS membership, ignored positional tokens, consuming a following value even when it starts `--`, repeated-key last assignment, current unknown/equals-looking key and `--` behavior, exact Number conversion including empty-string zero/NaN, present false Boolean flags and undefined deletion. Absent wideFont remains deleted. The bin parses before its existing gate try/catch and preserves actual error order and status2 missing-brand/status1 wrong-brand assertions. No executing-bin metadata import, second parser, friendly coercion or new CLI validation policy is selected; downstream strict metadata may refuse a numeric value without rewriting the actual parser's result.

### Same-instance adapter execution ports

The thin adapter creates exactly one actual branded declaration instance before importing execution dependencies. It supplies private source-owned ordinary-function gateways for the exact11 ports below. Gateways remain unbound until the complete actual source/catalog and every input/reference/whole-assignment join is admitted. The source-owned dependency loader then imports the real named functions, validates every slot as an own data function and atomically publishes a shallow frozen binding map exactly once. A failed binding leaves that map null/unbound and latches failure for the attempt; no partial publication or retry upgrades failure. Getter/Proxy maps, missing/extra slots and JSON functions refuse. Any premature gateway call fails before a real port and latches the attempt.

| Factory port | Actual module (relative to self-test where applicable) | Named export |
|---|---|---|
| `spawnSync` | `node:child_process` | `spawnSync` |
| `createServer` | `node:http` | `createServer` |
| `existsSync` | `node:fs` | `existsSync` |
| `readdirSync` | `node:fs` | `readdirSync` |
| `readFileSync` | `node:fs` | `readFileSync` |
| `statSync` | `node:fs` | `statSync` |
| `writeFileSync` | `node:fs` | `writeFileSync` |
| `build` | `esbuild` | `build` |
| `buildFixture` | `./gate-fixture/build.mjs` | `buildFixture` |
| `makePlant` | `./gate-fixture/build.mjs` | `makePlant` |
| `runGate` | `../gate/run.mjs` | `runGate` |

A gateway uses an ordinary function and `Reflect.apply(actualFunction, undefined, args)`, preserving the original bare named-import receiver, original argument references, exact synchronous return or promise object and thrown error identity. Never make all gateways async, reconstruct execution options from metadata or alter callback/hook/helper bodies. Same-instance callbacks and the original servers/document closure survive validation, binding and registration. After binding no new execution/cleanup lifetime policy is introduced; original Node before/test/after behavior and the separately reviewed trusted parent remain controlling.

The source graph has two phases. Before admission, only source-owned stdlib metadata operations, `release-qualification.mjs`, the pure declaration factory, coordinated options helper, source catalog/verified AST reader and actual shared CLI parser are used. The real gate/fixture/esbuild/http/child-process execution modules and Node registration attach point are not reached by malformed or foreign selection. After full admission, actual source/profile-bound dependency imports provide the exact table, then atomic bind precedes every Node test/group/hook attachment. Node registration has exactly the original `node:test` named exports `after`, `before`, `describe` and `test`; forwarding must retain their original bare-call receiver, overload, original callback/options references and order. No input JSON supplies a callable or an execution identity.

Pure source/VM control adapters may load the actual verified pure dependency graph under authored actuator denials, with exact source/hash/profile evidence; these adapters are not execution attestation. Preserve all original eight refusal predicates, all domain/runtime limits and the unchanged original callback/hook bodies. Any demonstrated instrumentation constraint needs explicit evidence/review; never count a missing module, parse/link/setup error or changed predicate as successful refusal. Trusted image/dependency/receipt/provider authority and real execution remain separate open gates.

## Portable source image and artifact DAG

Use a new external exact Git-blob execution image. A trusted parent independently resolves actual repository/commit/tree/object membership and every regular tracked path/mode/raw blob. No newline normalization or checkout equality assumption is allowed. The source-content digest covers canonical ordered entry tuples; actual origin commit/tree and manifest payload digest remain separate external facts. Include all relevant code, helpers, fixtures/assets, defaults, CLI, package/lock, tests, SDD, producer, solver, aggregate, workflow and publication code. No generated catalog/profile/cost/assignment or committed carrier/profile-hash pin joins its own source universe.

Refuse real dirty/index changes or untracked consumed source before image creation; record checkout-conversion audit separately from raw equality. Preserve the unrelated reserved-classes nominalM/no-byte-delta state without reset/restore/staging. Refuse symlink/gitlink/LFS-dependent consumed source, escapes, missing blobs, tracked node_modules/dist, unsupported paths or image beyond4,096 source entries/8MiB each/64MiB streamed total. Current filesystem count is not authenticated Git membership. When authorized, obtain a distinct original-image census for exact original-vs-refactored callback/options/closure comparison; preserve the old CRLF inventory and native evidence unchanged.

| Root role | Required relation |
|---|---|
| source_repo | Original governed checkout/object store, read-only during image execution, independently audited for dirty/untracked consumed source |
| execution_root | New external owned exact raw source image; all entrypoints/callback/fixture source resolve here |
| dependency_root | execution_root/node_modules, separately installed/profiled from image lock; no original/ancestor fallback |
| build_root | execution_root/dist, separately generated/profiled by the reviewed image recipe |
| evidence_root | External sibling for manifests/catalog/profiles/costs/assignment/approval/snapshots/receipts, outside repository/image/dependency/build roots |
| scratch_root | Separate fresh owned external sibling outside BOTH source_repo and execution_root, including an image with no .git; owner helper resolves .gate-selftest here |

Only declared dependency/build roots may be materialized inside the image. No qualification metadata is written there. Recheck every tracked image byte after install/build and execution; changed bytes make the attempt incomplete. Observe actual imported dependency/build paths/profiles. Parent ownership/freshness/image exclusions augment, rather than rewrite or overclaim, the exact owner root helper.

Canonical metadata is sorted-key ASCII JSON, ordered arrays, safe decimal integers, no duplicate fields, NaN, insignificant whitespace or trailing newline. Reject noncanonical carrier bytes rather than silently normalizing the approved value. Payload hashes live in parent descriptors, never self-fields. The acyclic order is:

1. Source content S/lock L/verified dependency-reader/build identities determine portable catalog K and ordered-ID digest O. K excludes origin-head/measurement/carrier/assignment identity.
2. Pre-execution `caos-g15-execution-profile/v1` E binds actual measured reference head/tree, S/K/L, actual dependencies/build/reader/browser/Node/OS/hardware/scheduler and producer/session. E has no future receipt-set, stream, cost or assignment digest.
3. Actual parent headers and case receipts bind S/K/E/session. Only afterward are complete actual receipt-set and parent-stream hashes computed.
4. Completed `caos-g15-reference-profile/v1` P contains inline E, sha(E), those actual set/stream hashes and exact case count. Earlier receipts do not refer to P.
5. `caos-g15-reference-costs/v1` binds S/K/O/sha(P)/session and complete ordered positive integer millisecond costs rounded upward with actual resolution disclosed.
6. `caos-g15-target-intent/v1` binds S/K/cost hash, separately intended target platform/browser/cap and budgets. It invents no actual target head/profile/run.
7. Compact `caos-g15-reference-envelope/v1` R joins source/catalog/P/costs/intent. Independent owner approval binds sha(R) and real reference provenance.
8. Source-owned bounded preflight/solver regenerates K and emits assignment for that approved immutable snapshot; HOLD emits no assignment. Actual target receipts follow, then aggregate/publication.

Source-image/catalog/dependency/build record schemas are `caos-g15-source-image/v1`, `caos-g15-catalog/v1`, `caos-g15-dependencies/v1` and `caos-g15-build/v1`. Generated artifacts stay external. Complete their actual producer/receipt/provider/certificate schemas under RQ3/RQ5/RQ6 before final source freeze; no authored fixture can substitute an execution certificate.

All relevant pure producer/solver/aggregate/workflow/publish/test/SDD code is implemented and independently reviewed against authored fixtures BEFORE final source freeze and reusable RQ4 measurements. RQ5/RQ6 therefore precede final RQ4. Earlier pilots are preliminary if source later changes; obtain appropriate final source-matched evidence without relabelling a failed/older run or authorizing favourable retries. Final local/consumer/reference evidence binds that same frozen image.

E permanently keeps actual H_ref and measured platform. H_target may differ only through authenticated equal raw tree/content/catalog, retaining H_ref in reference evidence. Target independently constructs its actual raw image and binds actual H_target/toolchain/provider workflow/run/attempt/artifact/job outcomes. Neither equal text nor input JSON supplies that authority; Windows/Node24 costs remain reference evidence, not Ubuntu/Node22 performance.

## Bounded reference carrier and same-run snapshot

Use the existing `fsantibanezleal/CAOS_APP_SHELL` repository's configuration variables; no Gist, release publication or extra service/access dependency. GitHub's documented48KB per variable/256KB combined organization-repository quota are external bounds; the stricter application contract below does not assume free quota. Missing/quota-omitted values HOLD. No provider configuration is performed by this design. [GitHub variables reference](https://docs.github.com/en/actions/reference/workflows-and-actions/variables)

| Exact repository variable | Value contract |
|---|---|
| G15_REFERENCE_JSON | Canonical ASCII/UTF-8 reference envelope, at most32,768 bytes before parse/depth12/8,192 lexical tokens, exact closed fields |
| G15_REFERENCE_SHA256 |64 lowercase hex bytes, exact envelope hash |
| G15_REFERENCE_APPROVAL_COMMENT_ID | Positive canonical decimal issue-comment ID as text, at most20 characters |
| G15_REFERENCE_APPROVAL_BODY_SHA256 |64 lowercase hex bytes, exact independently fetched owner approval-body hash |

Four values together are capped32,916 bytes. Actual serialization of authored shapes is4,735 bytes/871 lexical tokens/depth6 for283 synthetic costs and12,258 bytes/1,329 tokens/depth6 for512 maximum-safe-integer costs with all bounded version/release strings at their caps. Maximum pins add148 bytes. These sizing examples are synthetic and deliberately not authentic/approved/solver-feasible evidence; no split is needed for this closed wire. Full catalog/file manifests/callbacks/images/assignment are not transported. Ordered costs join regenerated catalog K/O/count, never shortened-name guesses.

The following object field sets are closed; unknown or duplicate fields refuse:

| Object/schema | Exact fields |
|---|---|
| reference-envelope/v1 | schema, source, catalog, profile, profile_sha256, costs_ms, costs_sha256, intent, intent_sha256 |
| source | repository, tree_sha1, content_sha256, lock_sha256 |
| catalog join | sha256, order_sha256, case_count |
| reference-profile/v1 | schema, execution_profile, execution_profile_sha256, receipt_set_sha256, parent_stream_sha256, case_count |
| execution-profile/v1 | schema, source_commit_sha1, source_tree_sha1, source_content_sha256, catalog_sha256, lock_sha256, dependencies_sha256, build_sha256, reader, runtime, browser, scheduler, producer |
| reader | package, version, module_sha256 |
| runtime | node, platform, release, arch, hardware_sha256 |
| browser | playwright, engine, version, revision, executable_sha256 |
| scheduler | environment_key, cap, group_defaults, owner_contract_sha256, work_root_role, serialization |
| producer | source_sha256, session_uuid |
| reference-costs/v1, reconstructed from envelope | schema, source_content_sha256, catalog_sha256, order_sha256, profile_sha256, session_uuid, costs_ms |
| target-intent/v1 | schema, source_content_sha256, catalog_sha256, costs_sha256, target_ref, target, browser_constraints, cap, execution_budget_ms, overhead_budget_ms, whole_job_budget_ms |
| target | runner_label, platform, arch, node_major |
| browser_constraints | source_pin_sha256, playwright, engine, revision |
| reference-approval/v1 | schema, repository, envelope_sha256, source_content_sha256, catalog_sha256, profile_sha256, receipt_set_sha256, reference_commit_sha1, scope |

Schema tags use the full `caos-g15-` prefix. SHA-256 is64 lowercase hex, commit/tree SHA-1 is40; syntax alone does not authenticate placeholders. Repository/target_ref are literal `fsantibanezleal/CAOS_APP_SHELL`/`refs/heads/main`. Reader package is typescript, reference platform win32 or linux, architecture x64 and engine chromium. Version/revision strings are nonempty ASCII `[A-Za-z0-9.+_-]` at most32 bytes; OS release uses that alphabet at most64. Session is canonical lowercase UUIDv4 of36 characters; case count1–512, cap1–4, group_defaults exactly[4,3]. Scheduler literals are `CAOS_GATE_TEST_CONCURRENCY`, `external-owned-scratch`, `parent-before-cases`. Producer source_sha256 is the actual source-manifest-bound raw producer-entry digest, separate from full S. Hardware/dependency/build/browser-executable hashes name actual retained records/bytes without private paths.

Target is exactly ubuntu-24.04/linux/x64/Node major22, with source-pinned Playwright/Chromium constraints and budgets1500000/300000/1800000ms. source_pin_sha256 binds source browser pins, never the reference executable relabelled Linux. Envelope and E source/tree/K/L joins agree; costs length equals K length and both counts. Reconstruct cost/profile/intent hashes from exact child records. All actual cases/streams are independently verified before P can be approved.

Approval is a separately fetched real owner-authored comment in existing issue278, whose entire canonical body is `caos-g15-reference-approval/v1` with scope `one-main-release-source-image`. Trusted provider identity/repository/issue/owner, body pin and envelope/source/K/P/receipt-set/actual H_ref joins must match. Root grants it only after actual raw reference evidence verification. This is a future root-owned action, not a new user prerequisite, saved setting or self-authorizing uploaded flag.

Exactly one source-controlled repository-context preflight reads the four variables. No environment/manual/caller/reusable-workflow/organization fallback or process-env substitution is permitted; unexpected precedence/scope/transfer, missing/empty/whitespace/truncated/mismatched/overlimit values HOLD. Pass structured data, never shell-interpolated JSON; log only bounded sizes/digests/status, not variables/environment/provider context contents. Freeze R/approval/provider context/regenerated K/source-owned assignment once in external evidence. Every job consumes that ONE same-run artifact ID/digest/output, never rereads mutable configuration or produces a different assignment. Actual run/attempt/artifact authority comes from the trusted provider/parent path.

The small downstream descriptor is capped4KiB; catalog/assignment stay in the hashed artifact. A required matrix above the provider's256-job limit HOLDs rather than omits cases. This is a transport refusal, not a selected shard count or max-parallel/capacity result. [GitHub workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)

### Exact local input and whole-map selection

`CAOS_GATE_INPUT_FILE` is an absolute parent-owned regular external path to `run-input.json`; `CAOS_GATE_SHARD_INDEX` is zero-based canonical decimal `0` or nonzero digit followed by digits, no sign/space/leading zero, below complete shard count. Only both genuinely undefined mean original full mode. One-only/null/empty/whitespace/falsy, relative/URL/control-character/aliased path or invalid index refuses before execution imports/hooks. Full mode emits no release-qualified marker and still validates independent source/scheduler/root policy.

`caos-g15-run-input/v1` has exactly schema, source_image, catalog, reference_envelope, approval_snapshot, target_profile, assignment, preflight_snapshot. Each non-schema field is exactly a name/bytes/sha256 descriptor for the fixed sibling basename source-image.json, catalog.json, reference-envelope.json, approval-snapshot.json, target-profile.json, assignment.json or preflight-snapshot.json respectively. Check actual raw lengths/hashes before parsing; no arbitrary path/function is supplied. Preflight snapshot references those source/catalog/reference/approval/target/assignment records and actual run context, never back to run-input.json. Downstream provider/target-estimate/certificate schemas remain required reviewed RQ3/RQ5/RQ6 work, with no substitute success flag.

`caos-g15-assignment/v1` has exactly schema, source_content_sha256, catalog_sha256, lock_sha256, reference_envelope_sha256, reference_profile_sha256, reference_costs_sha256, target_intent_sha256, target_profile_sha256, layout_kind, shards. layout_kind is reference-certified or target-provisional, a declared model domain rather than proof of performance/minimum/success. Source-owned preflight retains the separate verified proof/estimate artifacts. Shards are ordered nonempty arrays of nonempty stable-ID arrays, at most512 shards/512 total IDs. Validate the ENTIRE map first: exact once-only union equals K; no unknown, missing, duplicate, foreign or empty cases/shards; cases follow catalog order and shards deterministic solver order. Then return actual selected declaration references without execution or a qualification marker.

General catalog/assignment/referenced metadata is capped8MiB before decode, JSON depth32/131,072 lexical tokens, IDs128 characters/names2,048 and16 invocations per case. The carrier retains its stricter bounds. Reject unsupported types/aliases/nonfinite or unsafe numbers/unknown fields/duplicate keys/depth-size overflow/source-reader-profile mismatch before any fixture/setup. Inputs/outputs/scratch stay outside both source roots.

## Pure operational interfaces

Use a small stdlib Node module, `test/release-qualification.mjs`, for strict catalog/assignment/profile/receipt validation, deterministic layout and aggregate admission. Test through `test/releaseQualification.test.ts` with the existing runner. An external CLI under scripts may load these functions; public package runtime exports do not gain operational private paths.

Catalog: version, source tuple and ordered descriptors. Assignment: exact catalog digest, measured reference-profile/cost digests, separately declared intended target profile and nonempty ordered shard-to-case map, explicitly provisional until actual target execution. Receipt: exact head, run ID/attempt, shard ID, source/catalog/assignment/lock/browser/actual-profile digests, selected IDs, actual Node terminal events, every invoked gate/CLI outcome, raw logs and output descriptors. Aggregate: required job results plus verified actual receipts/artifacts and exact union, with a final success marker only after every predicate and actual target budget passes. Parse bounded strict JSON, reject unknown keys, duplicate keys/IDs, invalid sizes/digests, aliases, truncated or missing files and unbounded recursion. Read external owned paths; no repository/symlink output fallback. No arbitrary callback is supplied through JSON.

The execution adapter records actual assertion completion and Node test pass/fail/cancel/timeout, then rethrows the original error. A receipt's authored pass count is not authority. It requires matching real terminal events and all expected invocation results/artifacts. Case-level output records retain the real gate failures that the original planted callback checks; a plant does not pass merely because something failed. Multi-invocation and CLI cases keep each outcome and original exit-code assertions. Missing outputs or an unsettled callback remain incomplete. Cleanup errors remain failures even after assertions pass. Raw artifact descriptors are hashed after completion and retain capture manifests and bounded result metadata; the aggregate rechecks the received bytes.

Execution attestation begins at the trusted source-bound parent owning the actual Node runner child, exact argv/cwd/environment, native return/close status, original terminal event stream and joined setup/cleanup. Case descriptors declare expected invocation IDs/counts and complete effective options, including every multi-gate/CLI call; observed invocations must match exactly. Arbitrary externally supplied JSON terminals, internally consistent fabricated traces and unit-test ports are not an attested execution. CI aggregation additionally reads actual provider job conclusion and artifact IDs/digests for the declared workflow/head/run/attempt; uploaded receipt fields cannot supply that provider identity themselves. Retain raw streams and parent/provider bindings as evidence. Authored pure fixtures exercise validation only and emit no qualification marker.

No custom scheduler replaces Node test semantics or changes a timeout. Reuse the exact coordinated owner helper's `CAOS_GATE_TEST_CONCURRENCY` cap1–4, nominal4/3 limits and external-root semantics; default4/3 is not evidence this host supports4. Reject any presence of `CAOS_GATE_SELFTEST_CONCURRENCY`, including a matching value, with a migration error. Parent ownership/freshness/image exclusions augment the unchanged helper. Root selects explicit cap1 on the unqualified shared Windows host until the matched pilot establishes an admissible candidate profile.

## Measurement before layout

First finish and independently review all relevant pure RQ3/RQ5/RQ6 source, then freeze the integrated raw release image/catalog and actual Node, OS, Playwright, executable, lock and scheduler environment. Before native work, review a finite resource/preflight and known-handle cleanup protocol. Measure one cap1 and one candidate-cap profile using unchanged clip, exec-long-sentence, surface-focus-hud-covers, showcase-overlap-es, legit-long-document, legit-select-three-lines, showcase-legit-p05-33ms and legit-bars-narrow-hint. Expand this representative set if new release cases require it. Separately measure the indivisible complete clean matrix and obtain complete final source-bound reference costs; a representative pilot cannot supply them. Every failed/incomplete attempt is retained, with no favorable retry or extended deadline.

Record actual case, setup/build/teardown and whole-parent durations; actual complete results/options; CPU/load; sampled physical/commit/complete owned RSS; disk reserve and every owned cleanup outcome. Sampling gaps/unknown descendants and sampled-not-exact peaks are explicit. Reserve20GiB. Existing governed resource floors apply; this feature does not lower them. Profile admission requires every original positive/negative oracle to remain valid. Contention-related navigation/frame failures falsify a profile and are not waived as load.

Use total-cost and largest-case lower bounds; deterministic longest-case-first supplies an upper bound only. It does not prove a minimum. For a1500-second cap, costs800/700/600/500/400 fit two shards although greedy placement can demand three. Certify a minimum when a feasible placement meets the lower bound, or use bounded deterministic exact feasibility search between the bounds, stable-ID ties and symmetry pruning. Predeclare node/time/memory limits in the reviewed implementation. An unresolved search returns HOLD plus a proven lower/feasible upper interval, never a minimum claim or silently relaxed budget. Pure counterexamples and budget-exhaustion controls are mandatory.

The selected solver contract is at most512 cases, positive safe integer millisecond costs (actual durations rounded upward with that transformation disclosed),200,000 visited feasibility states and10,000ms monotonic elapsed time for the entire search, not a renewed deadline per candidate shard count. Use iterative depth-first branch-and-bound, stable descending cost order, equivalent-empty/capacity symmetry pruning and O(n+k) preallocated typed arrays; no unbounded memo table or recursive state-tree copies. Sum typed-array backing allocations before creation and refuse above32MiB; this is a solver-buffer bound, not a claim of total Node RSS. Limits cannot increase through input; a stricter test limit may only force HOLD. Each fully disproved shard count raises the proven lower bound; the retained feasible placement defines the upper bound. On exhaustion return HOLD with that interval and no certified assignment. Certification concerns only this frozen integer reference-cost bin-packing model, never physical scheduling optimality or target throughput. Pure controls check all budget boundaries, deterministic ties and the counterexample; actual solver/resource measurements remain separate.

Every measured reference cost must match its source/catalog/profile; a pilot is not full-case measurement. Unknown reference-case cost or an indivisible cost over the bound refuses certified reference-layout selection. Target OS/Node/hardware are independently declared and may differ from the reference device. First-platform bootstrap is explicit: a provisional layout may be derived from complete measured reference costs and disclosed target estimates, but it claims no target speed, minimum or measured budget. The one main target qualification starts only after full device/source/consumer validation and reviewed finite provisional cost/resource envelope; it does not require a preexisting successful target receipt. Actual same-head target receipts then establish every case, shard execution no greater than25 minutes, setup/cleanup no greater than5 minutes and whole-job30-minute bound before aggregate acceptance. Failure stays failed; no automatic paid retry, favorable measurement or timeout increase. If evidence cannot support a finite justified initial layout/cost envelope, execution remains blocked rather than assuming Windows costs apply to Linux.

Preserve original per-case timeouts even if longer than a job; timeout/cancellation fails that shard. Setup/install/browser downloads and transfers contribute to cost. Complete final local measurements validate the reference layout, and only the single actual main release run validates target-platform budget. Target minimum is not claimed without its own complete costs and certificate. This separation avoids making first target qualification depend on results that can exist only after it runs.

## Workflow and publication binding

Keep cheap build/unit/guards on trunk pushes, no PR, feature push or schedule trigger. Heavy component and G15 jobs require main plus an actual release condition; any retained manual input is boolean/defaultfalse and main-only with a separately documented needed-platform reason. Every truth-table combination is tested. Each job has a literal timeout no greater than30; unsupported expressions fail budget checks. Separate the complete component suite from the measured G15 shards. Matrix size and max-parallel are explicit measured choices, not added host/account capacity by implication.

An `always()` aggregate verifies all required job results and exact matching artifacts, including run attempt. It fails for skipped/cancelled/missing/timed-out jobs, zero tests, foreign or duplicate coverage, changed sources/options, missing/truncated/hash-mismatched output and planted outcomes without the correct owner assertion. A nonrelease policy skip emits no release-qualified receipt. Publishing inspects the actual successful main aggregate for the tag's exact source/package tuple before OIDC publication, without another browser run. Older/task/cheap-only status cannot qualify. No synthetic GitHub status is created.

PR270's cancelled exact-head check remains failed. A substantive mixed correction needs the governing exact-head merge gate; a genuinely CI-step-only skip-ci exception is separate and cannot admit mixed toolchain/runtime changes or override a failed status. Current gate tooling's representation gap must be resolved by a narrowly reviewed policy carrier if used; no local override is part of this feature. No cloud dispatch is authorized by this specification.

## Resource and correctness contract

Pure algorithms operate on bounded case/receipt metadata. Sorting is O(n log n) and coverage maps O(n); exact minimum certification is combinatorial in the worst case and therefore has explicit node/time/memory limits and HOLD semantics. No language-based speed claim is made. Node/stdlib matches the existing runner and avoids a Python/compiled/GPU dependency or transfer. Whole archive/log sizes are bounded before reads; streams hash large artifacts and bounded receipts retain descriptors, not image bodies. Precision is exact integer milliseconds/bytes within safe integer bounds and lowercase fixed-length hashes. Measurements report actual resolution and do not infer precise peaks from samples. New dependencies, backend rewrites and production runtime changes are unjustified here.

All names, schema sizes and resource caps must be finalized in the source-reviewed implementation before executing it. A specification, pure GREEN, local full pass, source PR merge, tagged package, registry artifact and deployed product remain distinct acceptance events.
