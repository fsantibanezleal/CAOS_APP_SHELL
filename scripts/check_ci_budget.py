"""ADR-0074 gate: CI and CD are cheap checks, run only for develop and main.

Fails when a workflow:
  - triggers on pull_request, on a schedule, or on a push to a branch other than
    develop/main/master;
  - has no top-level concurrency group;
  - has an actual job without a literal integer timeout-minutes from 1 to 30;
  - calls a reusable workflow whose actual job timeouts this guard cannot inspect;
  - installs the training stack (precompute lane, pipeline requirements, torch & co.);
  - runs a training, pipeline, bake or benchmark entry point;
  - runs a test suite in a product repo (data-pipeline/ or requirements-precompute.txt):
    tests run locally.
Stdlib only, so it runs before any install.
Usage: python scripts/check_ci_budget.py [repo_dir]
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
TRUNKS = {"develop", "main", "master"}
STACK_INSTALL = re.compile(
    r"download\.pytorch\.org|(pip|uv)\s+(pip\s+)?install\b[^\n#]*("
    r"requirements-precompute|data-pipeline/requirements|"
    r"\b(torch|torchvision|tensorflow|jax|jaxlib|transformers|lightning)\b)"
)
PIPELINE_RUN = re.compile(
    r"data-pipeline/\S+\.py|\brun_all\b|\bprecompute\b|\bbenchmark\b|stages\.train|--epochs\b|"
    r"\bcompare_bakes\b|\bbake\b|lab\.pipeline\b|-m\s+\S+\.pipeline\b"
)
PYTEST = re.compile(r"(^|[\s;&|])(python\s+-m\s+)?pytest\b")


def check_workflow(path: Path, product: bool) -> list[str]:
    errs: list[str] = []
    text = path.read_text(encoding="utf-8")
    name = path.relative_to(ROOT).as_posix()
    if re.search(r"^\s{2}pull_request(_target)?\s*:", text, re.MULTILINE):
        errs.append(f"{name}: pull_request trigger (ADR-0074 rule 4)")
    if re.search(r"^\s{2}schedule\s*:", text, re.MULTILINE):
        errs.append(f"{name}: schedule trigger (ADR-0074 rule 4)")
    for m in re.finditer(r"^\s{4}branches\s*:\s*\[([^\]]*)\]", text, re.MULTILINE):
        bad = {b.strip().strip("'\"") for b in m.group(1).split(",")} - TRUNKS - {""}
        if bad:
            errs.append(f"{name}: triggers on branches {sorted(bad)} (ADR-0074 rule 4)")
    if not re.search(r"^concurrency\s*:", text, re.MULTILINE):
        errs.append(f"{name}: no top-level concurrency group (ADR-0074 rule 5)")

    in_jobs, job, timeout, timeout_count, reusable = False, None, None, 0, False
    jobs: list[tuple[str, str | None, int, bool]] = []
    jobs_headers = 0
    seen_jobs: set[str] = set()
    for line in text.splitlines():
        if re.match(r"^jobs\s*:", line):
            jobs_headers += 1
            if jobs_headers != 1 or re.fullmatch(r"jobs\s*:\s*(?:#.*)?", line) is None:
                errs.append(f"{name}: cannot verify timeout-minutes in an unsupported or repeated jobs mapping")
            in_jobs = True
            continue
        if in_jobs and re.match(r"^\S", line):
            in_jobs = False
        if not in_jobs:
            continue
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        m = re.match(r"^  ([A-Za-z0-9_-]+)\s*:\s*(?:#.*)?$", line)
        if m:
            if job:
                jobs.append((job, timeout, timeout_count, reusable))
            job, timeout, timeout_count, reusable = m.group(1), None, 0, False
            if job in seen_jobs:
                errs.append(f"{name}: duplicate job '{job}' prevents unambiguous timeout-minutes verification")
            seen_jobs.add(job)
        elif re.match(r"^  \S", line):
            errs.append(f"{name}: cannot verify timeout-minutes; job mappings must use unquoted block keys")
        elif m := re.match(r"^    timeout-minutes\s*:\s*(.*)$", line):
            timeout_count += 1
            timeout = m.group(1).strip()
        elif re.match(r"^    uses\s*:", line):
            reusable = True
    if job:
        jobs.append((job, timeout, timeout_count, reusable))
    if not jobs:
        errs.append(f"{name}: no supported jobs found for timeout-minutes verification")
    for j, value, count, r in jobs:
        if r:
            # A caller's timeout cannot bound jobs in another workflow. This
            # stdlib guard does not resolve callees, so it cannot admit one.
            errs.append(f"{name}: job '{j}' reusable workflow has unverified actual timeout-minutes")
        elif count == 0:
            errs.append(f"{name}: job '{j}' has no timeout-minutes (ADR-0074 rule 5)")
        elif count > 1 or (count == 1 and re.fullmatch(r"(?:[1-9]|[12][0-9]|30)(?:\s+#.*)?", value or "") is None):
            errs.append(f"{name}: job '{j}' timeout-minutes must be one literal integer from 1 to 30 (ADR-0074 rule 5)")

    for i, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        if s.startswith("#"):
            continue
        if STACK_INSTALL.search(line):
            errs.append(f"{name}:{i}: installs the training stack (ADR-0074 rule 2)")
            continue
        is_cmd = re.match(r"^\s*(-\s*)?run\s*:", line) or re.match(r"^\s{10,}\S", line)
        if not is_cmd:
            continue
        if PIPELINE_RUN.search(line):
            errs.append(f"{name}:{i}: trains, bakes or runs the pipeline (ADR-0074 rule 1)")
        elif product and PYTEST.search(re.sub(r"^\s*(-\s*)?run\s*:", "", line)):
            errs.append(f"{name}:{i}: runs the test suite in CI; tests run locally (ADR-0074 rule 3)")
    return errs


def main() -> int:
    # A product has an offline lane: data-pipeline/ or a precompute requirements file.
    product = (ROOT / "data-pipeline").is_dir() or (ROOT / "requirements-precompute.txt").is_file()
    errs: list[str] = []
    for wf in sorted((ROOT / ".github" / "workflows").glob("*.y*ml")):
        errs += check_workflow(wf, product)
    for e in errs:
        print(f"::error::{e}")
    if not errs:
        print("ci budget: OK")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
