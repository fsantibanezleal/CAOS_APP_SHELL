# Unquantified cause weights

Status: implemented and independently reviewed; release/adoption pending. Issue 241. A missing estimate is not zero and is not a measured percentage. Existing numeric executive data remain valid.

## Requirements

UW-001 WHEN no defensible causal share is available, THE executive contract SHALL accept `weight: null` only with a bilingual `weight_note` explaining the missing quantification, with at least eight words per language and the existing writing limits.
Gate: test/executiveUnknownWeights.test.tsx::unknownCauseWeights

UW-002 WHEN numeric and unquantified causes are mixed, THE validator SHALL count only numeric shares against the existing maximum100 and SHALL preserve all existing numeric range/type checks.
Gate: test/executiveUnknownWeights.test.tsx::mixedCauseWeights

UW-003 WHEN a cause is unquantified, THE view SHALL show Not quantified or Sin cuantificar and the explanatory note, SHALL expose the state to assistive technology, and SHALL draw no percentage or magnitude bar for that cause.
Gate: test/executiveUnknownWeights.test.tsx::unknownCauseMarkup

UW-004 THE source schema, TypeScript validator and measured gate SHALL declare executive schema2.1.0 consistently and SHALL preserve valid2.0data, whose input has no schema-version field.
Gate: test/executive.test.ts::the schema accepts the fixture and the validator reports no problem

## Design

The numeric branch stays integers from 1 through 100. The new null branch means that quantification is not established. `weight_note` is optional for a numeric branch and required for null; both locales use the existing text contract. JSONSchema expresses the conditional requirement, while the lightweight TypeScript interpreter enforces the same semantic condition and includes the note in all writing checks. Known weights alone are summed. Null is never converted into a numeric visualization.

The rendered row carries data-exec-weight=unquantified and visible translated text. It has no bar child. The source field and its note use the existing field markers so the gate reads their actual rendered language. The minor schema extension is backward compatible with existing numeric documents; the shell fix releases as 0.26.004 and the template adopts it in its next patch.

## Tasks and acceptance

Write failing contract/rendering tests first, implement schema/type/semantic/rendering changes, update the gate version and fixture expectations, run focused and full unit tests, run the executive browser matrix and gate self-tests, build the package, review the diff independently, then follow the gated develop/main/package release workflow. The template must pass its installed-package gate before adoption is complete. No product-local schema override is an accepted final fix.

## Local verification

The final candidate passes342unit tests,324component browser tests,280fullgate self-tests and3additionalactualgateunknown/mixed/missing-noteplants. The recorded fullgate wrapper exited0. The candidate build and declaration build pass; SDD450requirement mapping, content and version coherence pass. Fullinstalled-templatecandidate adoption and develop/main/exactpackage publication remain separate release prerequisites.
