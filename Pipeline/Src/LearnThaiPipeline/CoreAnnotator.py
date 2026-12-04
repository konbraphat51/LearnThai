"""Runs the TypeScript rule-engine annotator (single source of truth for tone rules)."""

import shutil
import subprocess
from pathlib import Path

from LearnThaiPipeline.Paths import CORE_DIR


def run_annotator(raw_pack_path: Path, out_dir: Path) -> str:
    """Annotates a raw pack with the Core rule engine and returns the annotator's log.

    Args:
        raw_pack_path: Raw pack JSON produced by the pipeline.
        out_dir: Directory receiving Pack.json and ValidationReport.json.
    """
    pnpm = shutil.which("pnpm")
    if pnpm is None:
        raise RuntimeError("pnpm not found on PATH; install it and run `pnpm install` at the repository root")
    completed = subprocess.run([pnpm, "--dir", str(CORE_DIR), "run", "--silent", "annotate", str(raw_pack_path.resolve()), str(out_dir.resolve())], capture_output=True, text=True, encoding="utf-8", check=False)
    if completed.returncode != 0:
        raise RuntimeError(f"Annotator failed:\n{completed.stdout}\n{completed.stderr}")
    return completed.stdout
