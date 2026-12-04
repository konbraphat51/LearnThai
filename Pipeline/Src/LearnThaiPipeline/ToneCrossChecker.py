"""Independent tone check with PyThaiNLP, used to catch errors in the rule engine or the lexicon."""

from pythainlp.util import tone_detector

from LearnThaiPipeline.SeedLoader import JsonObject

_TONE_CODES: dict[str, str] = {"m": "M", "l": "L", "f": "F", "h": "H", "r": "R"}


def detect_syllable_tone(syllable: JsonObject) -> str | None:
    """Returns the spelling-derived tone code of one seed syllable, or None when it cannot be judged alone.

    Args:
        syllable: Seed syllable with `thai` and optional `leader` (implicit leaders need context PyThaiNLP lacks).
    """
    if syllable.get("leader"):
        return None
    detected: str = tone_detector(syllable["thai"])
    return _TONE_CODES.get(detected)


def compute_external_tones(lexemes: list[JsonObject]) -> dict[str, list[str | None]]:
    """Maps each lexeme id to the per-syllable tones PyThaiNLP derives from spelling.

    Args:
        lexemes: Lexeme seeds.
    """
    return {lexeme["id"]: [detect_syllable_tone(syllable) for syllable in lexeme["syllables"]] for lexeme in lexemes}
