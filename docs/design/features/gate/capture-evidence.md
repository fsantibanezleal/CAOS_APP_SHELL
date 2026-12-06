# Required browser capture evidence

Status: specified before implementation. Issue249 corrects evidence retention and failure accounting; existing navigation, layout, coverage and screenshot-selection policies remain binding.

## Boundary and invariants

Every required normal-route, flipcard-open, Focus and retained failure capture receives a monotonically increasing attempt identity. Its descriptor records kind, route, actual URL, complete tab trail, viewport, language, theme, wide-font mode and known subject identity (case/group/subview or card/deck). A field unavailable for a document is explicitly null, never inferred. The descriptor is serialized as strict ordinary JSON. No screenshot is claimed for an uncaptured measured state.

A fresh append-only `captures.jsonl` records each attempt before the browser call, followed by exactly one terminal success/failure/skip record. Every successful record carries its unique relative PNG path, byte count and SHA256 of actual screenshot bytes. PNG files use exclusive creation; repeated logical states and different tab/subject/wide states cannot overwrite earlier evidence. An unexpected existing file is a required-evidence failure. The normal screenshot policy is not capped; the existing maxShots cap applies only to extra failure captures and every capped attempt is explicitly recorded as skipped.

Screenshot rejection, empty/invalid PNG bytes, exclusive-write failure and manifest failure are errors, not resolved absence. Recoverable capture errors add G14 failures and retain an explicit failed record, so the gate returns nonzero while continuing other checks. If durable recording itself is impossible, the gate aborts nonzero rather than claiming a complete report. No retry, extra timeout or check waiver is introduced.

At completion the recorder verifies successful paths against their recorded bytes/hash, rejects missing/changed/extra files and checks every started attempt has exactly one terminal record. The report keeps the existing numeric `captures` count and adds the manifest version/path/hash/bytes and attempted/succeeded/failed/skipped totals. The HTML index links every successful PNG and the exact manifest, with state descriptors in captions. A successful unit or small journey does not substitute for the full final candidate gate.

## Selection and alternatives

Use a small standard-library Node recorder separated from `run.mjs`, with explicit descriptor values from its four actual capture sites. Node filesystem/crypto already serve this gate; no serialization, browser or numerical dependency is added. Sequence+descriptor identity plus exclusive writes is selected over filename suffixes alone, because suffixes do not account for failures or prove which bytes survive. A memory-only list cannot retain progress after interruption. Polling/observing the screenshot directory loses overwritten states and cannot report the browser's failed calls. A database is unnecessary for a single sequential gate process and would add setup/distribution complexity. Rust, GPU and WASM do not address this filesystem evidence contract.

Workload: existing full-template gate measured1204 states and produced242 surviving PNG names, with at least seven distinct earlier versions overwritten. Expected corrected output is hundreds of images, at most a few thousand records; the fixed attempt metadata is small relative to PNG bytes. Each successful PNG is written once and independently read once at final verification; hashing/write/finalization elapsed costs are reported separately from browser gate time. No performance improvement is asserted. The existing browser-produced PNG is held only for the active capture, and the recorder retains metadata rather than all image buffers.

## Acceptance

Meaningful controls exercise repeated logical names, wide and non-wide Focus, three executive tabs, identical descriptors captured twice, explicit screenshot rejection, malformed/empty screenshot data, pre-existing filename, changed/missing/unclaimed PNG, manifest-write failure and failure-cap behavior. Tests verify native errors, exact retained bytes/hash/state records and G14/nonzero integration rather than matching implementation text. A real browser integration verifies the actual `runGate` capture path and index; an independent reader examines representative native images and manifest bindings.

Before shell release, run independent source review, full required checks and the complete template gate against the packed candidate. After npm publication, pin the exact released package in the template and rerun its full gate. The separate observed navigation timeout remains unresolved until actual final-source full gate evidence establishes acceptance; no capture-source correction claims to fix navigation.
