"""Repository paths used by the pipeline."""

from pathlib import Path

REPO_ROOT: Path = Path(__file__).resolve().parents[3]
"""Repository root."""

SEEDS_DIR: Path = REPO_ROOT / "Content" / "Seeds"
"""Hand-curated seed data."""

OUTPUT_DIR: Path = REPO_ROOT / "Pipeline" / "Output"
"""Intermediate build outputs (git-ignored)."""

CORE_DIR: Path = REPO_ROOT / "Packages" / "Core"
"""TypeScript core package (rule engine annotator)."""

CONTENT_PACKS_DIR: Path = REPO_ROOT / "Packages" / "Client" / "public" / "ContentPacks"
"""Where the client loads content packs from."""
