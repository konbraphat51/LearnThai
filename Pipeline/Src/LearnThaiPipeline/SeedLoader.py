"""Loads and minimally validates the JSON seeds in Content/Seeds."""

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

JsonObject = dict[str, Any]
"""A parsed JSON object."""


@dataclass(frozen=True)
class SeedBundle:
    """All seed files loaded into memory."""

    lexemes: list[JsonObject]
    minimal_pair_sets: list[JsonObject]
    texts: list[JsonObject]
    grammar_points: list[JsonObject]
    chunk_items: list[JsonObject]
    speakers: JsonObject
    meta: JsonObject


def _read_json(path: Path) -> Any:
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def load_seeds(seeds_dir: Path) -> SeedBundle:
    """Reads every seed file and checks id uniqueness.

    Args:
        seeds_dir: Directory containing the seed JSON files.
    """
    lexemes: list[JsonObject] = _read_json(seeds_dir / "Lexicon.json")
    grammar: JsonObject = _read_json(seeds_dir / "Grammar.json")
    bundle = SeedBundle(
        lexemes=lexemes,
        minimal_pair_sets=_read_json(seeds_dir / "MinimalPairs.json"),
        texts=_read_json(seeds_dir / "Texts.json"),
        grammar_points=grammar["grammarPoints"],
        chunk_items=grammar["chunkItems"],
        speakers=_read_json(seeds_dir / "Speakers.json"),
        meta=_read_json(seeds_dir / "PackMeta.json"),
    )
    # ids must be unique within each collection
    for name, items in [("lexeme", bundle.lexemes), ("minimal pair set", bundle.minimal_pair_sets), ("text", bundle.texts)]:
        ids = [item["id"] for item in items]
        duplicates = {item_id for item_id in ids if ids.count(item_id) > 1}
        if duplicates:
            raise ValueError(f"Duplicate {name} ids: {sorted(duplicates)}")
    return bundle
