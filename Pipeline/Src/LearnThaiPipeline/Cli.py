"""Command-line entry point: `uv run learnthai <command>`."""

import argparse
import json
import sys
from pathlib import Path

from dotenv import load_dotenv

from LearnThaiPipeline.CoreAnnotator import run_annotator
from LearnThaiPipeline.PackBuilder import BuildReport, build_lexeme_lookup, build_raw_pack
from LearnThaiPipeline.Paths import CONTENT_PACKS_DIR, OUTPUT_DIR, REPO_ROOT, SEEDS_DIR
from LearnThaiPipeline.SeedLoader import JsonObject, load_seeds
from LearnThaiPipeline.TextSegmenter import segment_text
from LearnThaiPipeline.ToneCrossChecker import compute_external_tones
from LearnThaiPipeline.TtsSynthesizer import AzureVoice, synthesize_clips


def _command_build(args: argparse.Namespace) -> int:
    seeds = load_seeds(SEEDS_DIR)
    version: str = args.version or seeds.meta["version"]
    pack_dir = CONTENT_PACKS_DIR / version
    report = BuildReport()
    speakers: list[JsonObject]
    clips: list[JsonObject] = []
    if args.tts == "azure":
        voices = [AzureVoice(item["id"], item["voice"], item["split"]) for item in seeds.speakers["azure"]]
        speakers = [{"id": voice.speaker_id, "source": "tts", "split": voice.split} for voice in voices]
        clips = synthesize_clips(seeds.lexemes, voices, pack_dir)
    else:
        speakers = seeds.speakers["onDevice"]
    raw = build_raw_pack(seeds, version, speakers, clips, report)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    raw_path = OUTPUT_DIR / "RawPack.json"
    raw_path.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")
    print(run_annotator(raw_path, pack_dir), end="")
    (CONTENT_PACKS_DIR / "Latest.json").write_text(json.dumps({"version": version, "path": f"{version}/Pack.json"}), encoding="utf-8")
    for text_id, words in report.unknown_words_by_text.items():
        print(f"  [unknown-word] {text_id}: {', '.join(words)}")
    print(f"Pack {version} written to {pack_dir.relative_to(REPO_ROOT)}")
    return 0


def _command_check_tones(_args: argparse.Namespace) -> int:
    seeds = load_seeds(SEEDS_DIR)
    tones = compute_external_tones(seeds.lexemes)
    for lexeme in seeds.lexemes:
        print(lexeme["id"], lexeme["thai"], " ".join(tone or "-" for tone in tones[lexeme["id"]]))
    return 0


def _command_segment(args: argparse.Namespace) -> int:
    seeds = load_seeds(SEEDS_DIR)
    result = segment_text({"text": args.text}, build_lexeme_lookup(seeds.lexemes))
    print(" | ".join(token["surface"] + ("" if "lexemeId" in token or not token["isContent"] else "?") for token in result.tokens))
    return 0


def _command_analyze(args: argparse.Namespace) -> int:
    from LearnThaiPipeline.EventAnalyzer import analyze_experiment

    print(analyze_experiment(Path(args.csv), args.experiment, args.assessment))
    return 0


def main(argv: list[str] | None = None) -> int:
    """Parses arguments and runs a sub-command.

    Args:
        argv: Arguments (defaults to sys.argv).
    """
    load_dotenv(REPO_ROOT / ".env")
    parser = argparse.ArgumentParser(prog="learnthai", description="LearnThai content pipeline")
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", help="Build a content pack from Content/Seeds")
    build.add_argument("--version", help="Pack version (default: PackMeta.json)")
    build.add_argument("--tts", choices=["none", "azure"], default="none", help="Synthesize audio files (azure needs AZURE_SPEECH_KEY)")
    build.set_defaults(handler=_command_build)
    check = commands.add_parser("check-tones", help="Print PyThaiNLP spelling-derived tones for every lexeme")
    check.set_defaults(handler=_command_check_tones)
    segment = commands.add_parser("segment", help="Segment raw Thai text and mark unknown words with '?'")
    segment.add_argument("text")
    segment.set_defaults(handler=_command_segment)
    analyze = commands.add_parser("analyze", help="Compare experiment arms in an exported event CSV (needs the 'analysis' extra)")
    analyze.add_argument("csv")
    analyze.add_argument("--experiment", required=True)
    analyze.add_argument("--assessment", action="store_true", help="Use assessment answers instead of training answers")
    analyze.set_defaults(handler=_command_analyze)
    args = parser.parse_args(argv)
    handler = args.handler
    result: int = handler(args)
    return result


if __name__ == "__main__":
    sys.exit(main())
