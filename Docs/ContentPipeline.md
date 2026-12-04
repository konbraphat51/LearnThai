# Content pipeline

[日本語](ContentPipeline.ja.md)

The app never generates learning content at runtime. Content is built **offline** into a versioned, immutable **content pack**. Every learning event records the pack version it used (`contentPackVersion`), so analyses can tell which content a learner saw.

## 1. Flow

```mermaid
flowchart TD
  A[Content/Seeds/*.json<br/>hand-curated, review status per entry] --> B[SeedLoader]
  B --> C[TextSegmenter<br/>PyThaiNLP newmm with the lexicon as a custom dictionary]
  B --> D[ToneCrossChecker<br/>PyThaiNLP tone_detector, independent of our engine]
  B --> E{--tts azure?}
  E -- yes --> F[TtsSynthesizer<br/>Azure Speech REST, one mp3 per word × voice]
  E -- no --> G[on-device speakers<br/>browser speechSynthesis]
  C & D & F & G --> H[PackBuilder → Pipeline/Output/RawPack.json]
  H --> I[CoreAnnotator → pnpm --dir Packages/Core run annotate<br/>TypeScript ToneRuleEngine]
  I --> J[Packages/Client/public/ContentPacks/&lt;version&gt;/Pack.json<br/>ValidationReport.json, Audio/…]
  I --> K[ContentPacks/Latest.json]
```

## 2. Seeds (`Content/Seeds`)

| File                | Contents                                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Lexicon.json`      | Lexemes. Each syllable gives its Thai spelling chunk and IPA (`{"thai": "ไม่", "ipa": "mâj"}`), plus `leader` for an implicit leading consonant (e.g. สบาย). Also senses (ja/en), frequency rank, register, and a `review` status. |
| `MinimalPairs.json` | Minimal-pair sets per contrast (`tone:M-H-R`, `initial:p-pʰ-b`, `length:…`, `final:…`), with level (syllable/disyllable) and `use` (`train` / `assessment`)                                                                        |
| `Texts.json`        | Graded-reader texts, pre-segmented with `\|`, with comprehension questions (ja/en), a series, an episode, and `use`                                                                                                                |
| `Grammar.json`      | Grammar points and chunk items (sentence comprehension cards)                                                                                                                                                                      |
| `Speakers.json`     | On-device pseudo-speakers (pitch/rate) and Azure neural voices, each with a `train`/`test` split                                                                                                                                   |
| `PackMeta.json`     | Pack version, production prompt ids, experiment definitions                                                                                                                                                                        |

**What humans write vs. what is derived.** Humans write only the spelling and the IPA (pronunciation). The annotator derives everything else:

- initial class
- leader
- tone mark
- vowel length
- final
- live/dead
- rule tone
- rule case ids and letter ids

If the IPA tone disagrees with the rule tone, the annotator reports `rule-mismatch` (unless `isException` is set) and excludes the syllable from rule practice.

## 3. Validation (design 9)

| Check                                            | Where                          | Result                                  |
| ------------------------------------------------ | ------------------------------ | --------------------------------------- |
| IPA tone vs. rule-engine tone                    | `PackAnnotator`                | `rule-mismatch` (or the exception flag) |
| PyThaiNLP tone vs. rule-engine tone              | `ToneCrossChecker` + annotator | `external-mismatch`                     |
| Tone mark allowed for the class                  | `ToneRuleEngine`               | `invalid-spelling`                      |
| Unparseable IPA or spelling                      | `SyllableAnnotator`            | `parse-error` (the lexeme is dropped)   |
| References (sets, texts, chunks, clips, prompts) | `PackAnnotator`                | `unknown-reference`                     |
| Words in texts not in the lexicon                | `TextSegmenter`                | `[unknown-word]` printed by `build`     |

All findings are written to `ValidationReport.json`. The current sample pack has **118/118 lexemes with 0 issues**. Automatic checks do not replace native-speaker review: every seed entry stays `review.state: "draft"` until a reviewer changes it.

Implicit-leader syllables (e.g. the second syllable of สบาย) are skipped in the PyThaiNLP check, because `tone_detector` works on a written syllable in isolation.

## 4. Audio

- **Default (`--tts none`).** No audio files. The client speaks with the browser's Thai voice and varies pitch and rate per pseudo-speaker. This is a development fallback: it does **not** provide the talker variability that HVPT needs.
- **Azure (`--tts azure`).** Set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` in `.env`. The pipeline synthesizes every lexeme with every voice in `Speakers.json` into `ContentPacks/<version>/Audio/<speaker>/<lexeme>.mp3` and adds `AudioClip` records. Existing files are not re-synthesized. Test-split voices are used only in assessments.
- **Recorded speakers (recommended for research).** Add clips with `source: "recorded"` in the same layout. Native-speaker recordings are the gold standard for perception training and for the held-out assessment.

## 5. Commands

```bash
cd Pipeline
uv sync --all-extras                     # first time
uv run learnthai build                   # pack version from PackMeta.json, on-device audio
uv run learnthai build --version 0.2.0 --tts azure
uv run learnthai check-tones             # list PyThaiNLP tones for manual review
uv run learnthai segment "ป้ามีหมาในบ้าน"   # segmentation preview; '?' marks unknown words
uv run --extra analysis learnthai analyze events.csv --experiment exp-talker-count [--assessment]
uv run pytest && uv run mypy Src && uv run ruff check && uv run black --check .
```

`analyze` reads a CSV exported from **Settings → Export log (CSV)**. It fits a Bayesian binomial mixed model (`statsmodels` `BinomialBayesMixedGLM`, with random intercepts per item) comparing the arms of one within-learner experiment.

## 6. Versioning rules

- Never edit a published pack in place. Bump `PackMeta.json` → `version` and rebuild.
- The client loads `ContentPacks/Latest.json`. Old packs stay in place, so a past event can always be resolved against its pack.
- Keep ids (`lex-…`, `mps-…`, `txt-…`) stable across versions. The learner state is keyed by them.
