"""Assembles the raw content pack (pre rule-annotation) from seeds."""

from dataclasses import dataclass, field
from datetime import UTC, datetime

from LearnThaiPipeline.SeedLoader import JsonObject, SeedBundle
from LearnThaiPipeline.TextSegmenter import segment_text
from LearnThaiPipeline.ToneCrossChecker import compute_external_tones


@dataclass
class BuildReport:
    """Findings collected while building, for human review."""

    unknown_words_by_text: dict[str, list[str]] = field(default_factory=dict)


def build_lexeme_lookup(lexemes: list[JsonObject]) -> dict[str, str]:
    """Maps written forms to lexeme ids, preferring vocabulary entries over perception-only stimuli.

    Args:
        lexemes: Lexeme seeds.
    """
    lookup: dict[str, str] = {}
    for lexeme in sorted(lexemes, key=lambda item: (not item.get("isVocabulary", True), item["freqRank"])):
        lookup.setdefault(lexeme["thai"], lexeme["id"])
    return lookup


def build_texts(seeds: SeedBundle, report: BuildReport) -> list[JsonObject]:
    """Segments texts and links tokens to lexemes.

    Args:
        seeds: Loaded seeds.
        report: Report collecting unknown words.
    """
    lookup = build_lexeme_lookup(seeds.lexemes)
    texts: list[JsonObject] = []
    for text in seeds.texts:
        result = segment_text(text, lookup)
        if result.unknown_words:
            report.unknown_words_by_text[text["id"]] = result.unknown_words
        lexeme_ids = list(dict.fromkeys(token["lexemeId"] for token in result.tokens if "lexemeId" in token))
        texts.append(
            {
                "id": text["id"],
                "seriesId": text["seriesId"],
                "episode": text["episode"],
                "title": text["title"],
                "tokens": result.tokens,
                "questions": text["questions"],
                "lexemeIds": lexeme_ids,
                "generatedBy": text.get("generatedBy", "human"),
                "segmentationChecked": result.is_checked,
                "use": text["use"],
                "review": text.get("review", {"state": "draft"}),
            }
        )
    return texts


def build_raw_pack(seeds: SeedBundle, version: str, speakers: list[JsonObject], audio_clips: list[JsonObject], report: BuildReport) -> JsonObject:
    """Builds the raw pack consumed by the TypeScript annotator.

    Args:
        seeds: Loaded seeds.
        version: Pack version.
        speakers: Speaker records.
        audio_clips: AudioClip records.
        report: Build report.
    """
    return {
        "version": version,
        "builtAt": datetime.now(UTC).isoformat(timespec="seconds"),
        "lexemes": seeds.lexemes,
        "speakers": speakers,
        "audioClips": audio_clips,
        "minimalPairSets": seeds.minimal_pair_sets,
        "texts": build_texts(seeds, report),
        "grammarPoints": seeds.grammar_points,
        "chunkItems": seeds.chunk_items,
        "experiments": seeds.meta["experiments"],
        "productionPromptIds": seeds.meta["productionPromptIds"],
        "externalTones": compute_external_tones(seeds.lexemes),
    }
