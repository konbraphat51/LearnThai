"""Tests for seed loading, segmentation, tone cross-checking and pack assembly."""

from LearnThaiPipeline.PackBuilder import BuildReport, build_lexeme_lookup, build_raw_pack
from LearnThaiPipeline.Paths import SEEDS_DIR
from LearnThaiPipeline.SeedLoader import load_seeds
from LearnThaiPipeline.TextSegmenter import segment_text
from LearnThaiPipeline.ToneCrossChecker import detect_syllable_tone
from LearnThaiPipeline.TtsSynthesizer import build_ssml


def test_seeds_load_with_unique_ids() -> None:
    seeds = load_seeds(SEEDS_DIR)
    assert len(seeds.lexemes) > 100
    assert {item["use"] for item in seeds.minimal_pair_sets} == {"train", "assessment"}


def test_tone_detector_matches_rules_and_skips_implicit_leaders() -> None:
    assert detect_syllable_tone({"thai": "หมา", "ipa": "mǎa"}) == "R"
    assert detect_syllable_tone({"thai": "ม้า", "ipa": "máa"}) == "H"
    assert detect_syllable_tone({"thai": "นุก", "ipa": "nùk", "leader": "ส"}) is None


def test_presegmented_text_links_lexemes_and_reports_unknown_words() -> None:
    lookup = {"หมา": "lex-maa-R", "กิน": "lex-kin"}
    result = segment_text({"segmented": "หมา|กิน| |ข้าว"}, lookup)
    assert [token.get("lexemeId") for token in result.tokens] == ["lex-maa-R", "lex-kin", None, None]
    assert result.tokens[2]["isContent"] is False
    assert result.unknown_words == ["ข้าว"]
    assert result.is_checked


def test_raw_text_is_segmented_with_pythainlp() -> None:
    result = segment_text({"text": "หมากินข้าว"}, {"หมา": "a", "กิน": "b", "ข้าว": "c"})
    assert [token["surface"] for token in result.tokens] == ["หมา", "กิน", "ข้าว"]
    assert not result.is_checked


def test_lookup_prefers_vocabulary_entries() -> None:
    lookup = build_lexeme_lookup([{"id": "stim", "thai": "ก", "freqRank": 1, "isVocabulary": False}, {"id": "vocab", "thai": "ก", "freqRank": 9}])
    assert lookup["ก"] == "vocab"


def test_raw_pack_contains_all_sections_and_seed_texts_are_fully_known() -> None:
    seeds = load_seeds(SEEDS_DIR)
    report = BuildReport()
    raw = build_raw_pack(seeds, "0.0.0-test", seeds.speakers["onDevice"], [], report)
    assert report.unknown_words_by_text == {}
    assert set(raw) >= {"lexemes", "texts", "minimalPairSets", "externalTones", "experiments"}
    assert raw["texts"][0]["lexemeIds"][0] == "lex-paa-F"


def test_ssml_escapes_text() -> None:
    assert "&lt;" in build_ssml("<", "th-TH-PremwadeeNeural")
