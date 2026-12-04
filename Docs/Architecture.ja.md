# アーキテクチャ

[English](Architecture.md)

この文書は、[DesignSpec.ja.md](DesignSpec.ja.md)（設計書）がコードのどこでどう実装されているかを説明します。設計書は「何を・なぜ」、本書は「どこで・どう」を扱います。

## 1. 全体像

```mermaid
flowchart LR
  Seeds[Content/Seeds<br/>語彙・ミニマルペア・文章] --> Pipeline[Pipeline (Python/uv)<br/>分割・PyThaiNLP照合・TTS]
  Pipeline -->|RawPack.json| Annotator[Core CLI AnnotatePack<br/>声調規則エンジン]
  Annotator -->|Pack.json + ValidationReport.json| Packs[Client/public/ContentPacks/&lt;version&gt;]
  Packs --> Client[Client PWA (Vue 3)]
  Client <--> Core[Core (TypeScript)<br/>学習者モデル・スケジューラ・出題生成]
  Client <--> IDB[(IndexedDB<br/>イベントログ・設定・録音)]
  Client -->|JSON/CSV 書き出し| Analysis[Pipeline analyze<br/>混合効果 GLM]
```

- **ローカルファースト**：イベントログが唯一の正本です。学習者状態は常にログから導出します。起動時に `LearnerModelUpdater.rebuildState(events)` で組み立て、その後は `applyEvent` で逐次更新します。パラメータを変えてログを再生すれば、一貫した状態が再現されます。
- **Core は UI 非依存**：`Packages/Core` は純粋な TypeScript なので、ネイティブ版やサーバからも再利用できます。
- **規則エンジンは1つだけ**：パイプラインは、アプリが声調を説明するのと同じ TypeScript の `ToneRuleEngine` を呼び出して教材に注釈を付けます（`pnpm --dir Packages/Core run annotate`）。そのため、教材と説明が食い違うことはありません。

## 2. Packages/Core のモジュール

| フォルダ       | 責務                                                                                                                                                                                         | 設計書 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `Content`      | パックの型、`ContentIndex` による参照、`PackAnnotator`（シードへの注釈付けと参照の検証）                                                                                                     | 4, 9   |
| `Script`       | タイ文字表、`IpaParser`、`SyllableAnnotator`（綴りと IPA から音節情報を作る）、`ToneRuleEngine`（R1〜R6）                                                                                    | M3     |
| `Math`         | ベータ分布の CDF・分位点、正規分布の分位点、シード付き乱数（FNV-1a + mulberry32）                                                                                                            | —      |
| `Config`       | `MODEL_CONFIG_DEFAULT`：調整可能な閾値をすべて1か所に集約                                                                                                                                    | 5      |
| `LearnerModel` | `BetaEstimator`、`BktModel`、`ConfusionMatrix`、`FsrsGrader`、`VocabularyCardScheduler`（ts-fsrs）、`DiagnosisEngine`、`LearnerState`、`LearnerStateView`                                    | 3      |
| `Events`       | `LearningEvent` のスキーマ、`LearnerModelUpdater`（イベント → 状態）、CSV 書き出し、日付インデックス                                                                                         | 7      |
| `Experiments`  | `ExperimentAssigner`：（実験, 単位）のハッシュによる、学習者内での決定的な条件割付                                                                                                           | 8      |
| `Modules`      | 出題生成：`HvptTrialGenerator`、`VocabularyTaskGenerator`、`RuleExerciseGenerator`、`ReaderTextSelector`、`NewItemSelector`、`AudioCueResolver`、`AnswerEventFactory`（回答 → イベント項目） | M1〜M4 |
| `Scheduler`    | `SessionPlanner`（時間予算を5ブロックに配分）、`Interleaver`                                                                                                                                 | 5      |
| `Assessment`   | `AssessmentBuilder`：2週ごとのテスト（評価専用の項目と話者を使う）                                                                                                                           | 6      |
| `Session`      | `StepEventBuilder`：ステップと回答を `LearningEvent` に変換                                                                                                                                  | 7      |

### クラス図（主要な流れ）

```mermaid
classDiagram
  class ContentIndex {
    +pack: ContentPack
    +getLexeme(id)
    +listSetsForNode(nodeId)
    +trainSpeakers / testSpeakers
  }
  class LearnerState {
    perception: Record~nodeId, BetaNode~
    confusion
    bkt: Record~nodeId, BktState~
    cards: Record~cardId, VocabularyCardState~
    introduced* / reader / sessionsCompleted
  }
  class LearnerModelUpdater {
    +rebuildState(events) LearnerState
    +applyEvent(state, event)
  }
  class LearnerStateView {
    +computeStage(now)
    +listActivePerceptionNodes(day)
    +listDueCards(now)
    +checkPhoneticHidden(lexeme, day)
    +listConfirmedDiagnoses()
    +computeProgress(day)
  }
  class ExperimentAssigner {
    +assignArm(experimentId, unitId)
  }
  class SessionPlanner {
    +planSession(now, day, budget, sessionId, random) SessionPlan
    +buildClosingSteps(day, random)
  }
  class AssessmentBuilder {
    +buildAssessment(now, day, random) AssessmentSection[]
  }
  class HvptTrialGenerator
  class VocabularyTaskGenerator
  class RuleExerciseGenerator
  class ReaderTextSelector
  class NewItemSelector
  class AnswerEventFactory {
    +evaluateHvptAnswer()
    +evaluateCardAnswer()
    +evaluateSpeakRating()
    +evaluateRuleAnswer()
  }
  class StepEventBuilder {
    +buildAnswerEvent()
    +buildIntroEvents()
    +buildSessionStart/End()
  }
  class ToneRuleEngine {
    +deriveTone(input) ToneDerivation
  }

  LearnerModelUpdater --> LearnerState : builds
  LearnerStateView --> LearnerState
  LearnerStateView --> ContentIndex
  LearnerStateView --> ExperimentAssigner
  SessionPlanner --> LearnerStateView
  SessionPlanner --> HvptTrialGenerator
  SessionPlanner --> VocabularyTaskGenerator
  SessionPlanner --> RuleExerciseGenerator
  SessionPlanner --> ReaderTextSelector
  SessionPlanner --> NewItemSelector
  AssessmentBuilder --> LearnerStateView
  RuleExerciseGenerator --> ToneRuleEngine
  AnswerEventFactory --> ContentIndex
```

## 3. Packages/Client

| フォルダ／ファイル          | 責務                                                                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Services/LearnerStore.ts`  | アプリのストア。パックとログを読み込み、`LearnerState` を同期し、設定と書き出し・読み込みを担当する。リアクティブなのは `ui` だけで、ストア本体は `markRaw` |
| `Services/SessionRunner.ts` | セッションの状態機械。ステップを進めてイベントを記録し、締めのブロックを1回だけ追加する。UI が参照する `progress` はリアクティブ（配列は shallow）          |
| `Services/LocalDatabase.ts` | Dexie（IndexedDB）のテーブル：`events`、`settings`、`recordings`                                                                                            |
| `Services/AudioPlayer.ts`   | パック内の音声を再生する。音声がなければ `speechSynthesis` で代替し、話者ごとに音高と速さを変える。iOS の初回タップ制限にも対応                             |
| `Services/AudioRecorder.ts` | MediaRecorder（iOS では `audio/mp4` に切り替え）                                                                                                            |
| `Services/FileTransfer.ts`  | Web Share API（スマホの共有シート）で書き出し、使えなければダウンロード                                                                                     |
| `Components/Steps/*`        | ステップの種類ごとに1コンポーネント。`StepHost` が種類で振り分ける                                                                                          |
| `Components/Common/*`       | セッションの枠、開始ゲート（音声の解放）、再生ボタン、選択肢、フィードバック、固定フッター、タブバー／サイドバー                                            |
| `Components/Progress/*`     | 習熟度ベースの進捗：信用区間つきの知覚ノード、声調の混同行列、規則の BKT                                                                                    |
| `Views/*`                   | ホーム、セッション、テスト、進捗、設定                                                                                                                      |
| `I18n/*`                    | vue-i18n のメッセージ（既定は `En.ts`、日本語は `Ja.ts`）                                                                                                   |

スマホ対応：

- セーフエリアと `100dvh`
- タップ領域 48px と `touch-action: manipulation`
- 入力欄は 16px（iOS の自動ズームを防ぐ）
- 親指の届く位置に固定したフッター
- ダークモード
- PWA（アプリ本体とパックを事前キャッシュし、音声はキャッシュ優先）
- `vite --mode phone` で HTTPS 配信（マイクとサービスワーカーに必要）

PC 対応（`min-width: 1024px` とマウス等のポインタ端末）：

- タブバーを左のサイドバーに変える
- ホーム・進捗・設定は2列。セッション画面は集中できるよう1列（最大 760px）のままで、選択肢は複数列のグリッド
- キーボード操作（`Services/KeyboardShortcuts.ts`）：
  - `1`〜`9`：選択肢を選ぶ（`OptionGrid`）、発話カードでは自己評価
  - `Space`：そのステップの主な音声を再生（`PlayButton hotkey`）
  - `Enter`：次へ進む（`StepFooter`）、発話カードでは答えを表示
- 入力欄やフォーカス中のボタンへのキーはブラウザに任せる。キーの表示と操作のヒントは `(hover: hover) and (pointer: fine)` のときだけ出す

## 4. シーケンス：1日のセッション

```mermaid
sequenceDiagram
  actor L as 学習者
  participant V as SessionView
  participant S as LearnerStore
  participant P as SessionPlanner (Core)
  participant R as SessionRunner
  participant C as ステップのコンポーネント
  participant DB as IndexedDB

  L->>V: 「Tap to begin」をタップ（音声を解放）
  V->>S: createView(), readClock()
  V->>P: planSession(now, day, budget, sessionId, rng)
  P-->>V: SessionPlan（知覚・復習・新規・統合）
  V->>R: new SessionRunner(steps) + startSession()
  R->>S: recordEvent(session-start)
  S->>DB: appendEvent
  loop 各ステップ
    R-->>C: 現在のステップ
    L->>C: 回答
    C->>R: submitAnswer(AnswerEventFactory.evaluate…(task, response), rtMs)
    R->>S: recordEvent(answer)
    S->>S: LearnerModelUpdater.applyEvent（Beta / BKT / FSRS / 混同 / 診断）
    S->>DB: appendEvent
    C->>R: advanceStep()
  end
  R->>P: buildClosingSteps(day)（更新後のモデルから1回だけ）
  R->>S: recordEvent(session-end) → sessionsCompleted++
```

テストも同じ経路で `isAssessment: true` のイベントを記録します。`LearnerModelUpdater` はこれを技能の推定に使わず、`lastAssessmentDay` だけを更新します。

## 5. 学習者モデルの更新規則（要約）

| イベント                             | 更新内容                                                                                                                                                                                                                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HVPT の回答                          | **正解：** 正答と各誤答選択肢の対ノードすべてにベータの証拠を加える。**誤答：** 混同した対だけに加える。あわせて声調の混同行列と話者段階を更新する（20試行以上で正答率80%以上なら段階を上げる）                                                                                         |
| カードの回答（聞く・読む・チャンク） | 自動採点で FSRS を更新する（誤答 → Again、ヒントあり・遅い → Hard、速い → Easy、それ以外 → Good）。方向別の反応時間の中央値も更新する。読みカードは、その語の規則ノードと文字ノードの BKT も更新する。チャンクカードは文法ノードの BKT を更新する。聞くカードは声調の証拠にもなる（§6） |
| 発話カードの自己評価                 | 自己評価のグレードで FSRS を更新する                                                                                                                                                                                                                                                    |
| 規則問題の回答                       | 規則ケース（と前置字のケース）の BKT を更新する                                                                                                                                                                                                                                         |
| 導入イベント                         | 語・文字・規則・カードを導入済みにする。intro-card で FSRS カードを作る                                                                                                                                                                                                                 |
| 読み物の読了・辞書引き               | 読んだ語数、辞書を引いた回数、読んだ文章を記録する                                                                                                                                                                                                                                      |
| 診断                                 | カードを復習するたびに、その語の「聞く・読む・言う」のパターンを分類する。異なる2日以上で同じパターンが出たら確定する                                                                                                                                                                   |

## 6. v0.1 での設計書との差異・簡略化

- **語彙からの声調証拠**：聞くカード（A）の回答も、選択肢に正答の声調違いの語（分節音が同じで声調だけ違う語）がある場合は、声調知覚の証拠として使います。誤答はその声調違いの語を選んだときだけ数えます。これは設計書にない追加です。HVPT の証拠だけで分析したい場合は、イベントを `module` で絞り込んでください。
- **長母音の習得条件**：読み物の解放条件にある「長母音」は、`rule:R3:live-mid` が導入済みかどうかで近似しています。
- **語境界のフェード**：設計書 5-3 は語境界のタップ率を基準にしていますが、v0.1 では読んだ語あたりの辞書引き率（`unlock.boundaryOffTapRate`）を使っています。
- **評価専用の項目**：サンプルパックには評価専用の項目が少ないため、声調セクションは評価用のミニマルペア集合をテスト専用の話者で出題し、想起セクションは導入済みの語から抽出します。
- **音声**：端末の読み上げは開発用の代替で、話者の違いは音高と速さを変えて疑似的に作っています。実際の HVPT には複数の自然音声またはニューラル音声が必要です（`uv run learnthai build --tts azure`）。録音した話者の音声が理想です。
- **発話の評価**：録音は後でブラインド評定するために端末に保存します。自動の発音評価は第2段階（M5）の項目です。
- **第2段階のモジュール**：M5（発話フィードバック）、M6（会話）、薄い API は未実装です。

## 7. テスト

- `Packages/Core/Tests`：
  - 規則エンジン（R1〜R6 の表）
  - パックの注釈付け
  - 数学ユーティリティ
  - 学習者モデルの部品
  - 出題生成
  - 複数日の結合テスト（再生の決定性、テストの隔離、文字の解放、1日の新語上限、規則の例語が空でないこと）
- `Packages/Client/Tests`：実際のパックとメモリ上の IndexedDB で、ストアとランナーを検証します（保存と再読み込み、書き出し・読み込みの冪等性、リセット）。
- `Packages/Client/E2e/ResponsiveSmoke.mjs`：Playwright で iPhone 13 と Pixel 7（タップ操作）、1366×768 の PC（キーボードのみ）を模擬し、それぞれ3セッションを通しで操作します。横方向のはみ出しとコンソールエラーを確認し、キーボードで操作できなかったステップを報告し、スクリーンショットを `E2e/Screenshots/` に保存します。
- `Packages/Client/Tests/KeyboardShortcuts.test.ts`：数字キーの対応づけと、入力欄・ボタンへのキーの素通し。
- `Pipeline/Tests`：シードの読み込み、単語分割、声調の照合、未注釈パックの組み立て。
