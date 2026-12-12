"""Offline regression tests. Run with python3 scripts/test_assets.py."""
import hashlib
import io
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import build


class AssetTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.source = self.root / "cases/video/demo/runs/v1/source"
        self.source.mkdir(parents=True)
        self.code = self.source / "main.mm"
        self.code.write_bytes(b"my changes")
        self.files = {"sky.png": b"sky", "audio/mix.wav": b"music"}
        hashes = {name: hashlib.sha256(data).hexdigest() for name, data in self.files.items()}
        (self.source / "assets.json").write_text(json.dumps(hashes))
        self.archive = self.root / "local.zip"
        self.make_zip(self.files)
        self.configure(published=False)

        # Import the CLI with an isolated repository and no access to the network.
        root = patch.object(build, "ROOT", self.root)
        root.start()
        self.addCleanup(root.stop)
        with patch("urllib.request.urlopen") as self.request:
            self.restore = runpy.run_path(str(Path(__file__).with_name("fetch-assets.py")))["restore"]

    def configure(self, published):
        entry = dict(asset="assets/demo.zip", source="runtime.zip", run="v1", published=published)
        config = dict(repository="test/repo", releases={"demo": [entry]})
        (self.root / "media.json").write_text(json.dumps(config))

    def make_zip(self, files):
        with zipfile.ZipFile(self.archive, "w") as package:
            for name, data in files.items():
                package.writestr(name, data)
        digest = hashlib.sha256(self.archive.read_bytes()).hexdigest()
        (self.root / "SHA256SUMS").write_text(f"{digest}  downloads/demo/runtime.zip\n")

    def test_unpublished_and_check_only_never_download(self):
        with self.assertRaises(ValueError):
            self.restore("demo")
        self.configure(published=True)
        with self.assertRaises(ValueError):
            self.restore("demo", check=True)
        self.request.assert_not_called()
        self.assertFalse((self.source / "sky.png").exists())

    def test_download_once_then_skip_verified_files(self):
        self.configure(published=True)
        response = io.BytesIO(self.archive.read_bytes())
        response.geturl = lambda: "https://example.org/demo.zip"
        self.request.return_value = response
        self.restore("demo")
        self.restore("demo")
        self.request.assert_called_once()
        self.assertEqual(self.request.call_args.args[0], "https://github.com/test/repo/releases/download/assets/demo.zip")
        for name, data in self.files.items():
            self.assertEqual((self.source / name).read_bytes(), data)

    def test_offline_restore_preserves_code_and_local_edits(self):
        image = self.source / "sky.png"
        image.write_bytes(b"sky")
        self.restore("demo", archive=self.archive)
        self.assertEqual((self.source / "audio/mix.wav").read_bytes(), b"music")
        image.write_bytes(b"edited")
        with self.assertRaises(ValueError):
            self.restore("demo", archive=self.archive)
        self.assertEqual(image.read_bytes(), b"edited")
        self.assertEqual(self.code.read_bytes(), b"my changes")
        self.request.assert_not_called()

    def test_bad_archive_rejected_before_writing_any_files(self):
        self.archive.write_bytes(b"incorrect SHA")
        for changes in (None, {"audio/mix.wav": b"corrupt"}, {"main.mm": b"replacement"}):
            with self.subTest(changes=changes):
                if changes:
                    self.make_zip(self.files | changes)
                with self.assertRaises(ValueError):
                    self.restore("demo", archive=self.archive)
                self.assertEqual(self.code.read_bytes(), b"my changes")
                self.assertEqual(set(self.source.iterdir()), {self.code, self.source / "assets.json"})

    def test_repack_is_reproducible_and_excludes_unlisted_files(self):
        self.restore("demo", archive=self.archive)
        config = json.loads((self.root / "media.json").read_text())
        out = self.root / "downloads/demo/runtime.zip"
        build.pack_assets(config, "demo")
        first = out.read_bytes()
        with zipfile.ZipFile(out) as z:
            self.assertEqual(sorted(z.namelist()), sorted(self.files))
        build.pack_assets(config, "demo")
        self.assertEqual(first, out.read_bytes())
        (self.source / "sky.png").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            build.pack_assets(config, "demo")
        self.assertEqual(first, out.read_bytes())

    def test_symlink_is_rejected(self):
        outside = self.root / "outside"
        outside.mkdir()
        try:
            (self.source / "audio").symlink_to(outside, target_is_directory=True)
        except OSError as exc:
            self.skipTest(str(exc))
        with self.assertRaises(ValueError):
            self.restore("demo", archive=self.archive)
        self.assertFalse((outside / "mix.wav").exists())
        self.assertFalse((self.source / "sky.png").exists())


if __name__ == "__main__":
    unittest.main()
