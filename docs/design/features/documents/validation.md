# Validation: document surfaces

SHD-088 opts SurfacePage into document framing without changing the existing surface default.
Use the shell stylesheet and a direct AppShell child; no product CSS or outer page-body wrapper.
Static markup checks one document marker/root, tab row, and Focus control; unset and false match.
The browser fixture measures column/heading/lede/body widths and root padding at 1280x800 and
390x844 in EN/ES and light/dark. It changes view and sub-view, enters Focus, exits with Escape and
button, and checks URL state, selected sub-view and restored document framing. Generic mode keeps
its measured lede cap at desktop width. Main runs the full shell release gates after scoped checks.

SHD-089 through SHD-092 add an honest missing-quantification state. Contract tests cover all-null and mixed causes,
missing or untranslated explanations, short/blank/overlong text, invalid numeric shares and known totals above100.
Rendering tests inspect the actual unknown branch in both languages: it has visible explanation and no magnitude bar.
All three schema-version authorities are checked together. Existing numeric fixtures retain their validation and markup.

SHD-093 closes the filename-only citation gap without changing source URL fields
or schema versions. A whole trimmed title/note matching a common file extension
is refused by the same additional non-global regex in both semantic and rendered
guards. The expression accepts Unicode and spaced basenames and slash/backslash
paths; its negative lookahead excludes HTTP/HTTPS resource text anywhere in the
candidate. Existing
file-number, PDF, publication-date and sentence rules remain. A descriptive title
such as "Node.js documentation" is not a filename-only value. This bounded
heuristic does not claim to identify every possible filesystem name.

The real valid executive fixture is checked before EN/ES title/note plants such
as README.md, benchmark.csv, experiment.ipynb, Unicode paths and Windows paths.
Positive controls include ordinary titles, version numbers and HTTPS PDF/HTML/
Markdown resources. A separate equality control runs every sample through the
actual exported validator helper and the rendered-note guard. These source tests
precede the complete packed-template, consumer and release acceptance; no
published/adopted-release claim follows from the focused controls alone.
