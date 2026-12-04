"""Segments reading texts into tokens and links them to lexemes."""

from dataclasses import dataclass

from pythainlp.tokenize import word_tokenize
from pythainlp.util import dict_trie

from LearnThaiPipeline.SeedLoader import JsonObject


@dataclass(frozen=True)
class SegmentationResult:
    """Tokens of one text plus words missing from the lexicon."""

    tokens: list[JsonObject]
    unknown_words: list[str]
    is_checked: bool


def segment_text(text: JsonObject, lexeme_id_by_thai: dict[str, str]) -> SegmentationResult:
    """Builds tokens from a pre-segmented `segmented` string (human-checked) or a raw `text` (PyThaiNLP newmm over the lexicon).

    Args:
        text: Text seed.
        lexeme_id_by_thai: Lookup from written form to lexeme id.
    """
    if "segmented" in text:
        surfaces: list[str] = text["segmented"].split("|")
        is_checked = True
    else:
        # segment against our lexicon so tokens match teaching units; out-of-lexicon spans surface as unknown words
        surfaces = word_tokenize(text["text"], custom_dict=dict_trie(set(lexeme_id_by_thai)), engine="newmm", keep_whitespace=True)
        is_checked = False
    tokens: list[JsonObject] = []
    unknown: list[str] = []
    for surface in surfaces:
        # whitespace and punctuation are not content
        if not surface.strip() or all(not ("ก" <= char <= "๛") for char in surface):
            tokens.append({"surface": surface, "isContent": False})
            continue
        lexeme_id = lexeme_id_by_thai.get(surface)
        if lexeme_id is None:
            unknown.append(surface)
            tokens.append({"surface": surface, "isContent": True})
        else:
            tokens.append({"surface": surface, "lexemeId": lexeme_id, "isContent": True})
    return SegmentationResult(tokens=tokens, unknown_words=unknown, is_checked=is_checked)
