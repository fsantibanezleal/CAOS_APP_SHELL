# Validation: failure-diagnostics

All runtime checks are prospective. No RED/GREEN, browser, reporter, unit, build, install or candidate import is released in this authoring unit.

| Control | Literal or boundary | Required falsification |
|---|---|---|
| D01 | TRIAGE_PRIMARY/TRIAGE_STACK; actual default-isolated worker held through bounded owned records | TAP shows both before release; Spec only after a200ms held interval/start-end barriers. Both require valid held/observing/released acknowledgements, no expiry, actualexit1, close and natural EOF. Setup5s and observation5s are separate stages; observation starts once and uses remaining parent deadline. Normalclose5s/failureclose5s/termination2s unchanged. Missing setup is never reporter RED. |
| D02 | Ordered Owned context close, Owned browser close, Owned server close with three distinct literal stacks and a cause | All readable fields/ordered references before the exact original throw; non-enumerable aggregate children and repeated references survive. |
| D03 | Throwing getters/proxies/toJSON/toString/array iterator; prototype8/9; independent depth8/9, nodes64/65, repeated indexes64/65, text4096/4097, bytes65536/65537 | Exact fields/reasons/counts, no competing cap masking, no hooks, explicit cycle/shared refs. Byte vector manual base4552, fourteen4095 plus3654/3655 messages; newline/escaping/non-ASCII included. |
| D04 | Writer sentinel, both sinks rejecting, synchronous Object.keys serializer sentinel, synthetic withheld-release/unobserved-close | Separate identity-preserved administrative outcomes; serializer descriptor restored before assertions; explicit bounded serialization_failure marker and original throw. Owned-only final cancellation/listener removal/destroy/unref cannot turn unknown close/EOF into success or remove foreign listeners. |
| D05 | tests344/pass344 with all four zero negative counts; omit/duplicate/change every count; complete-looking incomplete capture | Exact actual count capsule accepts only unique complete matching totals; real runner bytes unchanged. |

The original344 browser cases and379 existing units remain in order and retain every assertion. New pure unit controls are additional and counted separately. Full qualification still requires complete natural capture and zero failure/cancel/skip/todo on the exact reviewed successor. The full5400000ms+2000ms observation and native30000ms operations remain unchanged. Actual performance/resource/flush guarantees are not inferred from source bounds.
