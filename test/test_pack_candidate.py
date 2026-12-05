"""Local-candidate safety tests; all generated files use the configured external test root."""
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import importlib.util
_spec = importlib.util.spec_from_file_location("shell_candidate_pack", Path(__file__).resolve().parents[1] / "scripts/pack_candidate.py")
pack = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pack)


class CandidateTests(unittest.TestCase):
    def setUp(self):
        external = os.environ.get("CAOS_TEMP_ROOT") or os.environ.get("RUNNER_TEMP")
        if not external:
            raise RuntimeError("Set CAOS_TEMP_ROOT to an external test directory.")
        Path(external).mkdir(parents=True, exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(prefix="candidate-pack-test-", dir=external)
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)

    def fixture(self):
        root = self.base / "source"
        root.mkdir()
        content = {"package.json": json.dumps({"name": "@fasl-work/caos-app-shell", "version": "0.26.4", "files": ["dist", "styles.css", "chart.css", "reserved-classes.json", "VERSION"]}), "LICENSE": "MIT\n", "README.md": "Private candidate test fixture\n", "VERSION": "0.26.004\n", "dist/index.js": "export const actual = 1;\n", "styles.css": ".fixture-known { color: red; }\n", "chart.css": ".fixture-chart { color: blue; }\n", "reserved-classes.json": '{"unrelated":"must not be copied"}\n'}
        for name, text in content.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
        script = root / "scripts/reserved-classes.mjs"
        script.parent.mkdir()
        script.write_bytes((Path(__file__).resolve().parents[1] / "scripts/reserved-classes.mjs").read_bytes())
        return root

    def test_prerelease_and_paths_are_strict(self):
        self.assertEqual(pack.display_version("0.27.0-clustering.1"), "0.27.000")
        for value in ["0.27.0", "../0.27.0-dev", "0.27.0-dev/escape", "0.27.0-01"]:
            with self.assertRaises(ValueError):
                pack.display_version(value)
        for value in ["../escape", "/absolute", "C:/outside", "x\\outside", "a/../b", "a//b", "a/./b", ".git/config"]:
            with self.assertRaises(ValueError):
                pack.safe_relative(value)

    def test_tar_bytes_are_deterministic_and_regular(self):
        one = pack.tar_gzip({"package/b.txt": b"b", "package/a.txt": b"a"})
        two = pack.tar_gzip({"package/a.txt": b"a", "package/b.txt": b"b"})
        self.assertEqual(one, two)
        self.assertEqual(one[4:8], b"\0\0\0\0")
        with tarfile.open(fileobj=io.BytesIO(one), mode="r:gz") as archive:
            self.assertEqual(archive.getnames(), ["package/a.txt", "package/b.txt"])
            for member in archive.getmembers():
                self.assertTrue(member.isfile())
                self.assertEqual(member.mtime, 0)
                self.assertEqual((member.uid, member.gid), (0, 0))
        with self.assertRaises(ValueError):
            pack.tar_gzip({"package/A.txt": b"one", "package/a.txt": b"two"})

    def test_stage_is_private_and_does_not_copy_dirty_reserved_manifest(self):
        root = self.fixture()
        before = {p: (root / p).read_bytes() for p in ["package.json", "VERSION", "reserved-classes.json"]}
        stage = self.base / "stage"
        files = pack.stage_payload(root, stage, "0.27.0-clustering.1")
        manifest = json.loads(files["package/package.json"])
        self.assertEqual(manifest["version"], "0.27.0-clustering.1")
        self.assertTrue(manifest["private"])
        original = json.loads(before["package.json"])
        del manifest["private"]
        manifest["version"] = original["version"]
        self.assertEqual(manifest, original)
        self.assertEqual(files["package/VERSION"], b"0.27.000\n")
        self.assertIn("fixture-known", json.loads(files["package/reserved-classes.json"])["classes"])
        self.assertNotIn(b"must not be copied", files["package/reserved-classes.json"])
        self.assertIn("package/LICENSE", files)
        self.assertIn("package/README.md", files)
        for p, value in before.items():
            self.assertEqual((root / p).read_bytes(), value)

    def test_duplicate_declared_files_and_existing_stages_are_refused(self):
        root = self.fixture()
        manifest = json.loads((root / "package.json").read_text())
        manifest["files"].append("dist/index.js")
        (root / "package.json").write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            pack.package_paths(root)
        existing = self.base / "already"
        existing.mkdir()
        with self.assertRaises(FileExistsError):
            pack.stage_payload(root, existing, "0.27.0-clustering.1")

    def test_links_and_output_inside_the_source_are_refused(self):
        root = self.fixture()
        with self.assertRaises(ValueError):
            pack.external_output(root, root / "output")
        outside = self.base / "outside"
        outside.mkdir()
        link = root / "linked"
        try:
            link.symlink_to(outside, target_is_directory=True)
        except OSError:
            if os.name != "nt":
                raise
            result = subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(outside)], capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr.decode(errors="replace"))
        with self.assertRaisesRegex(ValueError, "[Ll]ink|junction"):
            pack.checked_path(root, "linked/file.txt")

    def test_archive_snapshot_rejects_links_and_duplicate_inputs(self):
        raw = io.BytesIO()
        with tarfile.open(fileobj=raw, mode="w") as archive:
            member = tarfile.TarInfo("unsafe-link")
            member.type = tarfile.SYMTYPE
            member.linkname = "../outside"
            archive.addfile(member)
        with self.assertRaises(ValueError):
            pack.read_snapshot(raw.getvalue())

    def test_freeze_cannot_overlay_the_unrelated_protected_manifest(self):
        root = self.fixture()
        entries = []
        for relative in pack.RUNTIME:
            path = root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("explicit source fixture")
            entries.append({"path": relative, "sha256": pack.digest(path.read_bytes())})
        entries.append({"path": "reserved-classes.json", "sha256": pack.digest((root / "reserved-classes.json").read_bytes())})
        freeze = self.base / "freeze.json"
        freeze.write_text(json.dumps({"schema_version": "caos-shell-candidate-freeze/1", "source_git_head": "a" * 40, "files": entries}))
        with self.assertRaisesRegex(ValueError, "Protected"):
            pack.load_freeze(root, freeze)
        with patch.object(pack, "_changed_paths", return_value={"e2e/story-viewport.test.ts"}):
            with self.assertRaisesRegex(ValueError, "Unfrozen"):
                pack._verify_dirty_scope(root, {"files": []}, [])
        raw = io.BytesIO()
        with tarfile.open(fileobj=raw, mode="w") as archive:
            for _ in range(2):
                member = tarfile.TarInfo("duplicate.txt")
                archive.addfile(member, io.BytesIO())
        with self.assertRaises(ValueError):
            pack.read_snapshot(raw.getvalue())


if __name__ == "__main__":
    unittest.main()
