# Tasks: browser transport

1. State the three original-request contracts and the independent failure oracles before implementation (SHG-096 to SHG-098).
2. Implement the owned loopback server, pending-read binding, original Playwright/CDP request observers and failure-preserving cleanup.
3. Implement literal top-level native cases for complete EOF, valid-JSON truncation and explicit abort; emit actual metrics and browser identity.
4. Check TypeScript syntax/types and unchanged SDD bindings. These source checks do not launch a browser or establish native acceptance.
5. Run the native three-case suite with the reviewed installed browser, retain its real stdout/exit and inspect every observation before accepting the toolchain prerequisite.
6. Run the remaining full shared-base and product gates through the normal release/adoption workflow. A scoped transport pass does not complete those gates.

Native execution and the final release remain pending until their actual retained results exist.
