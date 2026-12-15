# Design: strict typing

Adjacent declarations describe the actual ESM gate APIs without changing gate JavaScript. Unvalidated metadata stays unknown, nullable returns stay nullable, and mutable source arrays remain mutable. Test-only annotations preserve emitted executable tokens. Explicit unused-parameter alpha changes and the unused hook result binding retain callback arity and the exact hook call/order.

The whole strict project extends the library project and adds all test and browser-test sources. Compile-only positive and negative API contracts are checked in one genuine compiler invocation; unused negative directives fail compilation. No product/test module executes during compilation. The runtime unit journey executes that compiler once with --listFiles and checks every source inclusion and unchanged source snapshot.

The journey owns one child, a 120-second primary bound, 2-second observation bound, 122-second administrative deadline, 2MiB output limit, 10,000-file/50MiB source snapshot limit and a 180-second parent bound. Timeout, output overflow, spawn/capture error or missing natural stream closure fail. Forced stream detachment never certifies child/descendant termination. No retry or new dependencies. A scheduled timer cannot guarantee hard OS preemption.

Converting runtime gate modules, weakening strict/noUnused flags, broad ambient any declarations and changing public nullable APIs were rejected because they alter behavior or erase supported contracts. Static checks do not establish runtime/browser/release acceptance.
