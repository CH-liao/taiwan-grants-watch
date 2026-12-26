"""Offline checks for the CLI's isolated PDF reader."""
import sys
import unittest
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from watch import prepare_pdf_reader


class UpdateTests(unittest.TestCase):
    def test_old_reader_downloads_once_and_rechecks_cached_bytes(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            digest = sha256(b"fixture").hexdigest()
            (root / "requirements.lock").write_text(
                f"pypdf==7.4.2 \\\n    --hash=sha256:{digest}\n", encoding="utf-8")
            name = "pypdf-7.4.2-py3-none-any.whl"

            def download(command, **options):
                self.assertIn("--require-hashes", command)
                self.assertIn("--only-binary=:all:", command)
                (Path(command[command.index("--dest") + 1]) / name).write_bytes(b"fixture")

            with patch("watch.HERE", root), patch("importlib.metadata.version", return_value="6.16.2"), \
                    patch("subprocess.run", side_effect=download) as run, patch.object(sys, "path", sys.path.copy()):
                prepare_pdf_reader()
                cached = Path(sys.path.pop(0))
                self.assertEqual(cached.read_bytes(), b"fixture")
                prepare_pdf_reader()
                self.assertEqual(sys.path.pop(0), str(cached))
                run.assert_called_once()
                cached.write_bytes(b"tampered")
                run.side_effect = OSError("offline")
                with self.assertRaises(OSError):
                    prepare_pdf_reader()
                self.assertNotIn(str(cached), sys.path)

    def test_supported_reader_keeps_existing_environment(self):
        with patch("importlib.metadata.version", return_value="7.2.0"), patch("subprocess.run") as run:
            prepare_pdf_reader()
            run.assert_not_called()
