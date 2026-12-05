#!/usr/bin/env python3
"""Build a private, frozen, unpublished shell candidate without changing shared manifests.

Run with Python -I -B. Requires existing Node/tsup dependencies and an external output directory.
No npm lifecycle, install, registry or network command is used.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import zlib

MAX_FILE = 32 * 1024 * 1024
MAX_TOTAL = 64 * 1024 * 1024
RUNTIME = {"src/workbench/StoryFrame.tsx", "styles.css", "gate/run.mjs", "gate/inpage.mjs"}
PROTECTED = ("package.json", "VERSION", "reserved-classes.json")
SCOPED = RUNTIME | {"docs/04_views.md", "scripts/pack_candidate.py", "test/test_pack_candidate.py", "test/packCandidate.test.ts", "test/storyViewport.test.tsx", "test/storyViewportEs.test.tsx", "e2e/story-viewport.test.ts", "e2e/story-viewport-gate.test.ts"}
VERSION = re.compile(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)")


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def json_bytes(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def safe_relative(value: str) -> str:
    if not isinstance(value, str) or not value or "\\" in value or ":" in value or any(ord(c) < 32 or 0xD800 <= ord(c) <= 0xDFFF for c in value):
        raise ValueError("Unsafe relative input path")
    path = PurePosixPath(value)
    if path.is_absolute() or str(path) != value or any(p in (".", "..", ".git") for p in path.parts):
        raise ValueError("Unsafe traversal or noncanonical path")
    devices = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)), *(f"LPT{i}" for i in range(1, 10))}
    if any(p.endswith((" ", ".")) or p.split(".")[0].upper() in devices for p in path.parts):
        raise ValueError("Unsafe nonportable input path")
    return value


def _linked(path: Path) -> bool:
    info = path.lstat()
    return path.is_symlink() or bool(getattr(info, "st_file_attributes", 0) & 0x400)


def _no_links(path: Path) -> None:
    for current in (path, *path.parents):
        if (current.exists() or current.is_symlink()) and _linked(current):
            raise ValueError("Link or junction input/output is refused")


def checked_path(root: Path, relative: str) -> Path:
    relative = safe_relative(relative)
    root = root.resolve(strict=True)
    path = root.joinpath(*PurePosixPath(relative).parts)
    _no_links(path)
    if not path.resolve(strict=False).is_relative_to(root):
        raise ValueError("Input escapes the source root")
    return path


def external_output(root: Path, output: Path) -> Path:
    _no_links(output.absolute())
    root, output = root.resolve(strict=True), output.resolve(strict=False)
    if output == root or output.is_relative_to(root) or root.is_relative_to(output):
        raise ValueError("Output/stage must be external to the upstream checkout")
    if any((parent / ".git").exists() for parent in (output, *output.parents)):
        raise ValueError("Output/stage must be outside Git checkouts")
    return output


def display_version(value: str) -> str:
    match = VERSION.fullmatch(value)
    if not match or any(part.isdigit() and len(part) > 1 and part.startswith("0") for part in match[4].split(".")):
        raise ValueError("A canonical prerelease version is required")
    return f"{int(match[1])}.{int(match[2]):02d}.{int(match[3]):03d}"


def _validate_names(names) -> None:
    names = list(names)
    if any(not isinstance(name, str) for name in names):
        raise ValueError("Invalid relative input path")
    seen = set()
    for name in sorted(names):
        safe_relative(name)
        key = name.casefold()
        if key in seen:
            raise ValueError("Duplicate or case-colliding input path")
        seen.add(key)
    for name in seen:
        if any(str(parent) in seen for parent in PurePosixPath(name).parents if str(parent) != "."):
            raise ValueError("Duplicate or conflicting ancestor file input")


def _declarations(root: Path) -> list[str]:
    manifest = json.loads(checked_path(root, "package.json").read_text(encoding="utf-8"))
    if manifest.get("name") != "@fasl-work/caos-app-shell" or not isinstance(manifest.get("files"), list) or not manifest["files"]:
        raise ValueError("Expected the shell's declared npm file list")
    for item in manifest["files"]:
        safe_relative(item)
        if any(c in item for c in "*?[]"):
            raise ValueError("Only literal declared npm paths are supported")
    _validate_names(manifest["files"])
    return [*manifest["files"], "package.json", "LICENSE", "README.md"]


def package_paths(root: Path) -> list[str]:
    result = []

    def visit(relative: str):
        path = checked_path(root, relative)
        mode = path.lstat().st_mode
        if stat.S_ISDIR(mode):
            children = sorted(path.iterdir(), key=lambda p: p.name)
            if not children:
                raise ValueError("An empty declared package directory is refused")
            for child in children:
                visit(child.relative_to(root).as_posix())
        elif stat.S_ISREG(mode):
            if path.stat().st_size > MAX_FILE:
                raise ValueError("Package file exceeds its size limit")
            result.append(relative)
        else:
            raise ValueError("Special package input is refused")

    for item in _declarations(root):
        visit(item)
    _validate_names(result)
    if "reserved-classes.json" not in result or "VERSION" not in result:
        raise ValueError("Declared shell metadata is missing")
    if sum(checked_path(root, item).stat().st_size for item in result) > MAX_TOTAL:
        raise ValueError("Package payload exceeds its size limit")
    return sorted(result)


def stage_payload(root: Path, stage: Path, version: str) -> dict[str, bytes]:
    display = display_version(version)
    stage = external_output(root, stage)
    stage.mkdir(parents=True, exist_ok=False)
    paths = package_paths(root)
    for relative in paths:
        if relative == "reserved-classes.json":
            continue  # Never copy the shared dirty generated manifest.
        target = stage.joinpath(*PurePosixPath(relative).parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(checked_path(root, relative).read_bytes())
    manifest = json.loads((stage / "package.json").read_text(encoding="utf-8"))
    manifest["version"], manifest["private"] = version, True
    (stage / "package.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    (stage / "VERSION").write_text(display + "\n", encoding="utf-8", newline="\n")
    node = shutil.which("node")
    if not node:
        raise ValueError("Existing Node installation is required")
    generator = checked_path(root, "scripts/reserved-classes.mjs")
    subprocess.run([node, str(generator)], cwd=stage, check=True, capture_output=True)
    return {"package/" + relative: checked_path(stage, relative).read_bytes() for relative in paths}


def tar_gzip(files: dict[str, bytes]) -> bytes:
    _validate_names(files)
    if any(len(value) > MAX_FILE for value in files.values()) or sum(map(len, files.values())) > MAX_TOTAL:
        raise ValueError("Archive exceeds its size limit")
    raw = io.BytesIO()
    with gzip.GzipFile(fileobj=raw, mode="wb", filename="", mtime=0, compresslevel=9) as zipped:
        with tarfile.open(fileobj=zipped, mode="w", format=tarfile.PAX_FORMAT) as archive:
            for name, value in sorted(files.items()):
                member = tarfile.TarInfo(name)
                member.size, member.mtime = len(value), 0
                member.uid = member.gid = 0
                member.uname = member.gname = ""
                member.mode = 0o755 if "/bin/" in name else 0o644
                archive.addfile(member, io.BytesIO(value))
    return raw.getvalue()


def read_snapshot(data: bytes) -> dict[str, bytes]:
    result, seen = {}, set()
    if len(data) > MAX_TOTAL:
        raise ValueError("Source snapshot exceeds its size limit")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as archive:
        for member in archive:
            name = safe_relative(member.name.rstrip("/"))
            if name.casefold() in seen:
                raise ValueError("Duplicate source snapshot input")
            seen.add(name.casefold())
            if member.isdir():
                continue
            if not member.isfile() or member.size > MAX_FILE:
                raise ValueError("Source snapshot links or special files are refused")
            stream = archive.extractfile(member)
            if stream is None:
                raise ValueError("Source snapshot file is unreadable")
            result[name] = stream.read(MAX_FILE + 1)
    _validate_names(result)
    if sum(map(len, result.values())) > MAX_TOTAL:
        raise ValueError("Source snapshot exceeds its size limit")
    return result


def _git(root: Path, *args: str) -> bytes:
    return subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True).stdout


def load_freeze(root: Path, path: Path) -> dict:
    freeze = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(freeze, dict) or set(freeze) != {"schema_version", "source_git_head", "files"} or freeze.get("schema_version") != "caos-shell-candidate-freeze/1" or not re.fullmatch(r"[a-f0-9]{40}", str(freeze.get("source_git_head", ""))) or not isinstance(freeze.get("files"), list):
        raise ValueError("Invalid source freeze manifest")
    if any(not isinstance(entry, dict) or set(entry) != {"path", "sha256"} for entry in freeze["files"]):
        raise ValueError("Invalid source freeze entry")
    names = [entry.get("path") for entry in freeze["files"]]
    _validate_names(names)
    freeze["files"] = sorted(freeze["files"], key=lambda entry: entry["path"])
    if not RUNTIME.issubset(names):
        raise ValueError("Source freeze omits required runtime identities")
    if any(name in PROTECTED for name in names):
        raise ValueError("Protected shared manifests cannot enter the scoped overlay")
    for entry in freeze["files"]:
        if not re.fullmatch(r"[a-f0-9]{64}", str(entry.get("sha256", ""))) or digest(checked_path(root, entry["path"]).read_bytes()) != entry["sha256"]:
            raise ValueError("Frozen source file identity differs: " + entry["path"])
    if _git(root, "rev-parse", "HEAD").decode().strip() != freeze["source_git_head"]:
        raise ValueError("Source Git HEAD differs from the freeze")
    return freeze


def _changed_paths(root: Path) -> set[str]:
    changed = _git(root, "diff", "--name-only", "-z", "HEAD").decode().split("\0")
    untracked = _git(root, "ls-files", "--others", "--exclude-standard", "-z").decode().split("\0")
    return set(filter(None, changed + untracked))


def _verify_dirty_scope(root: Path, freeze: dict, payload_paths: list[str]) -> None:
    allowed = {entry["path"] for entry in freeze["files"]} | {"reserved-classes.json"}
    sensitive = set(payload_paths) | {"package-lock.json", "tsup.config.ts", "tsconfig.json", "scripts/reserved-classes.mjs"}
    for relative in _changed_paths(root) - allowed:
        if relative in SCOPED or relative.startswith("docs/design/features/story-viewport/") or relative.startswith(("src/", "gate/", "bin/")) or relative in sensitive:
            raise ValueError("Unfrozen compiled/packaged source change: " + relative)


def _inventory(files: dict[str, bytes]) -> list[dict]:
    return [{"path": name, "sha256": digest(value), "bytes": len(value)} for name, value in sorted(files.items())]


def build_candidate(root: Path, output: Path, version: str, freeze_path: Path) -> dict:
    display_version(version)
    _no_links(root.absolute())
    root = root.resolve(strict=True)
    output = external_output(root, output)
    freeze = load_freeze(root, freeze_path)
    protected = {relative: checked_path(root, relative).read_bytes() for relative in PROTECTED}
    manifest = json.loads(protected["package.json"])
    # Build the existing installed tool directly; never invoke npm prebuild/prepare/publish.
    node = shutil.which("node")
    tool = checked_path(root, "node_modules/tsup/dist/cli-default.js")
    if not node or not tool.is_file():
        raise ValueError("Existing Node/tsup installation is required; nothing is installed automatically")
    _verify_dirty_scope(root, freeze, _declarations(root))
    name = "fasl-work-caos-app-shell-" + version
    output.mkdir(parents=True, exist_ok=True)
    names = {kind: name + suffix for kind, suffix in {"package": ".tgz", "source": ".source.tgz", "patch": ".patch", "receipt": ".receipt.json"}.items()}
    if any((output / value).exists() for value in names.values()) or (output / ("stage-" + version)).exists():
        raise FileExistsError("Candidate output already exists; choose a new external output directory")
    subprocess.run([node, str(tool)], cwd=root, check=True)
    load_freeze(root, freeze_path)
    payload = stage_payload(root, output / ("stage-" + version), version)
    _verify_dirty_scope(root, freeze, package_paths(root))
    for relative, value in protected.items():
        if checked_path(root, relative).read_bytes() != value:
            raise ValueError("Shared protected source changed during candidate build: " + relative)
    # A clean tracked baseline plus only the reviewed frozen overlay excludes unrelated dirty files.
    tree_sizes = _git(root, "ls-tree", "-rlz", "HEAD").split(b"\0")
    total, expected = 0, {}
    for row in filter(None, tree_sizes):
        metadata, relative = row.split(b"\t", 1)
        metadata = metadata.split()
        if len(metadata) < 4 or metadata[0] not in (b"100644", b"100755") or metadata[1] != b"blob" or not metadata[3].isdigit():
            raise ValueError("Source baseline contains a non-file entry")
        total += int(metadata[3])
        expected[safe_relative(relative.decode("utf-8"))] = metadata[2].decode("ascii")
    if total > MAX_TOTAL:
        raise ValueError("Source baseline exceeds its size limit")
    source = read_snapshot(_git(root, "-c", "core.autocrlf=false", "-c", "core.eol=lf", "archive", "--format=tar", freeze["source_git_head"]))
    # Git archive can apply export/eol attributes. Verify the actual blob identities, not normalized text.
    if set(source) != set(expected) or any(hashlib.sha1(b"blob " + str(len(value)).encode() + b"\0" + value).hexdigest() != expected[path] for path, value in source.items()):
        raise ValueError("Source archive differs from the raw tracked Git HEAD blobs")
    # Preserve exact clean input bytes (including line endings), while excluding the dirty generated manifest.
    for relative in package_paths(root):
        if relative != "reserved-classes.json" and not relative.startswith("dist/"):
            source[relative] = checked_path(root, relative).read_bytes()
    for entry in freeze["files"]:
        source[entry["path"]] = checked_path(root, entry["path"]).read_bytes()
    patch = _git(root, "diff", "--binary", "HEAD", "--", *[entry["path"] for entry in freeze["files"]])
    source_files = {"source/" + path: value for path, value in source.items()}
    source_files["candidate/freeze.json"] = json_bytes(freeze)
    source_files["candidate/scoped.patch"] = patch
    source_files["candidate/README.md"] = ("# Private unreleased shell candidate\n\nThe source tree starts from verified raw Git HEAD blobs, then preserves exact clean packaged inputs and the frozen scoped overlay.\nThe npm payload uses a private prerelease manifest; this is not a registry release.\nTo recreate its verified receipt, overlay source/ onto the identified cached Git checkout,\ninstall its locked build dependencies from an acquired offline cache, then run\npython -I -B scripts/pack_candidate.py --candidate-version " + version + " --freeze ../candidate/freeze.json --output-dir <external-directory>.\nThe original MIT LICENSE and baseline metadata are retained.\n").encode()
    archives = {names["package"]: tar_gzip(payload), names["source"]: tar_gzip(source_files), names["patch"]: patch}
    load_freeze(root, freeze_path)
    receipt = {"schema_version": "caos-shell-local-candidate/1", "private_unreleased": True, "candidate_version": version, "source_version": manifest["version"], "source_git_head": freeze["source_git_head"], "source_freeze": freeze, "payload": _inventory(payload), "source_archive_files": _inventory(source_files), "artifacts": _inventory(archives), "build": {"command": ["node", "node_modules/tsup/dist/cli-default.js"], "node": subprocess.run([node, "--version"], check=True, capture_output=True, text=True).stdout.strip(), "tsup": json.loads(checked_path(root, "node_modules/tsup/package.json").read_text())["version"], "python": sys.version.split()[0], "zlib": zlib.ZLIB_VERSION}, "shared_protected": [{"path": relative, "sha256": digest(value)} for relative, value in sorted(protected.items())]}
    for relative, value in archives.items():
        with (output / relative).open("xb") as stream:
            stream.write(value)
    with (output / names["receipt"]).open("xb") as stream:
        stream.write(json_bytes(receipt))
    return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--candidate-version", required=True)
    parser.add_argument("--freeze", type=Path, required=True)
    args = parser.parse_args()
    receipt = build_candidate(args.root, args.output_dir, args.candidate_version, args.freeze)
    print(json.dumps({"candidate_version": receipt["candidate_version"], "private_unreleased": True, "source_git_head": receipt["source_git_head"], "artifacts": receipt["artifacts"]}, sort_keys=True))


if __name__ == "__main__":
    main()
