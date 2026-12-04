# 教材パイプライン

[English](ContentPipeline.md)

アプリは、学習中に教材を生成しません。教材は **オフライン** で、版番号つきの変更されない **教材パック** としてビルドします。学習イベントにはそれぞれ使ったパックの版（`contentPackVersion`）が記録されるので、分析のときに学習者がどの教材を見たかが分かります。

## 1. 流れ

```mermaid
flowchart TD
  A[Content/Seeds/*.json<br/>人手で作成、項目ごとに確認状態を持つ] --> B[SeedLoader]
  B --> C[TextSegmenter<br/>PyThaiNLP newmm（語彙を独自辞書として使用）]
  B --> D[ToneCrossChecker<br/>PyThaiNLP tone_detector（自前エンジンとは独立）]
  B --> E{--tts azure?}
  E -- yes --> F[TtsSynthesizer<br/>Azure Speech REST、語×声ごとに mp3]
  E -- no --> G[端末内の話者<br/>ブラウザの speechSynthesis]
  C & D & F & G --> H[PackBuilder → Pipeline/Output/RawPack.json]
  H --> I[CoreAnnotator → pnpm --dir Packages/Core run annotate<br/>TypeScript の ToneRuleEngine]
  I --> J[Packages/Client/public/ContentPacks/&lt;version&gt;/Pack.json<br/>ValidationReport.json, Audio/…]
  I --> K[ContentPacks/Latest.json]
```

## 2. シード（`Content/Seeds`）

| ファイル            | 内容                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Lexicon.json`      | 語彙。音節ごとにタイ文字の綴りと IPA を書く（`{"thai": "ไม่", "ipa": "mâj"}`）。暗黙の前置子音がある場合は `leader` を書く（例：สบาย）。ほかに意味（日・英）、頻度順位、使用域、確認状態 `review` |
| `MinimalPairs.json` | 対立ごとのミニマルペア集合（`tone:M-H-R`、`initial:p-pʰ-b`、`length:…`、`final:…`）。レベル（単音節／2音節）と用途 `use`（`train`／`assessment`）                                                 |
| `Texts.json`        | 段階別読み物。`\|` で分割済みの本文、内容理解問題（日・英）、シリーズ、話数、用途                                                                                                                 |
| `Grammar.json`      | 文法項目とチャンク問題（文の理解カード）                                                                                                                                                          |
| `Speakers.json`     | 端末内の疑似話者（音高・速さ）と Azure のニューラル音声。それぞれ `train`／`test` に分ける                                                                                                        |
| `PackMeta.json`     | パックの版、発話課題の語 ID、実験の定義                                                                                                                                                           |

**人が書くもの・自動で導くもの**：人が書くのは綴りと IPA（発音）だけです。次の情報はすべて注釈器が導きます。

- 頭子音のクラス
- 前置字
- 声調記号
- 母音の長さ
- 末子音
- 生音節・死音節
- 規則から決まる声調
- 規則ケース ID と文字 ID

IPA の声調と規則の声調が食い違う場合は、`rule-mismatch` として報告し（`isException` が付いていれば報告しない）、その音節を規則練習から外します。

## 3. 検証（設計書 9章）

| 検査                                     | 場所                        | 結果                                    |
| ---------------------------------------- | --------------------------- | --------------------------------------- |
| IPA の声調 と 規則エンジンの声調         | `PackAnnotator`             | `rule-mismatch`（または例外フラグ）     |
| PyThaiNLP の声調 と 規則エンジンの声調   | `ToneCrossChecker` + 注釈器 | `external-mismatch`                     |
| そのクラスに使える声調記号か             | `ToneRuleEngine`            | `invalid-spelling`                      |
| 解析できない IPA・綴り                   | `SyllableAnnotator`         | `parse-error`（その語はパックから除外） |
| 参照（集合・文章・チャンク・音声・課題） | `PackAnnotator`             | `unknown-reference`                     |
| 文章中の語彙にない語                     | `TextSegmenter`             | `build` が `[unknown-word]` を表示      |

結果はすべて `ValidationReport.json` に出力されます。現在のサンプルパックは **118/118 語で指摘0件** です。自動検査は母語話者の確認の代わりにはなりません。シードの各項目は、確認者が変えるまで `review.state: "draft"` のままです。

暗黙の前置字を持つ音節（สบาย の2音節目など）は、PyThaiNLP の照合から外しています。`tone_detector` は書かれた音節を単独で判定するためです。

## 4. 音声

- **既定（`--tts none`）**：音声ファイルは作りません。クライアントがブラウザのタイ語音声で読み上げ、疑似話者ごとに音高と速さを変えます。これは開発用の代替で、HVPT に必要な話者の多様性は **得られません**。
- **Azure（`--tts azure`）**：`.env` に `AZURE_SPEECH_KEY` と `AZURE_SPEECH_REGION` を設定します。`Speakers.json` のすべての声で全語を合成し、`ContentPacks/<version>/Audio/<speaker>/<lexeme>.mp3` に保存して `AudioClip` を追加します。既存のファイルは合成し直しません。test 用の声はテストでだけ使います。
- **録音した話者（研究用に推奨）**：同じ配置で `source: "recorded"` の音声を追加します。知覚訓練と評価専用のテストには、母語話者の録音が最良です。

## 5. コマンド

```bash
cd Pipeline
uv sync --all-extras                     # 初回
uv run learnthai build                   # 版は PackMeta.json から、音声は端末内
uv run learnthai build --version 0.2.0 --tts azure
uv run learnthai check-tones             # 確認用に PyThaiNLP の声調を一覧表示
uv run learnthai segment "ป้ามีหมาในบ้าน"   # 分割の確認（未知語は ? 付き）
uv run --extra analysis learnthai analyze events.csv --experiment exp-talker-count [--assessment]
uv run pytest && uv run mypy Src && uv run ruff check && uv run black --check .
```

`analyze` は、「設定 → ログを書き出す（CSV）」で出力した CSV を読み込みます。ベイズ二項混合モデル（`statsmodels` の `BinomialBayesMixedGLM`、項目ごとのランダム切片）で、学習者内実験の条件どうしを比較します。

## 6. 版の管理ルール

- 公開したパックはその場で書き換えないでください。`PackMeta.json` の `version` を上げてビルドし直します。
- クライアントは `ContentPacks/Latest.json` を読み込みます。古いパックは残すので、過去のイベントがどのパックを使ったかを常にたどれます。
- ID（`lex-…`、`mps-…`、`txt-…`）は版をまたいで変えないでください。学習者状態はこの ID で管理されています。
