# Requirements: strict typing

Status: live

| ID | Requirement | Gate |
|---|---|---|
| SHR-009 | THE strict test project SHALL include every original source, test, browser test and compile-contract fixture with strict, noUnused and noEmit checks. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-010 | THE gate declarations SHALL preserve actual arguments, discriminated results, Promise, nullable and unknown-data contracts. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-011 | Malformed fixtures SHALL preserve their original assertions and runtime inputs, using type-only boundary annotations. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-012 | THE public workbench hook SHALL retain its nullable outside-provider contract. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-013 | THE static compiler SHALL leave all current source paths and bytes unchanged. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-014 | THE compiler journey SHALL accept only native zero with complete natural bounded output capture and no retry. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
| SHR-015 | THE static result SHALL remain distinct from runtime, browser, G15, consumer, publication and adoption acceptance. | `test/strictTyping.test.ts::SHR-009 to SHR-015: the complete strict test graph and public contracts compile without source mutation` |
