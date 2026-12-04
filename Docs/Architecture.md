# Architecture

[日本語](Architecture.ja.md)

This document explains how the code implements [DesignSpec.md](DesignSpec.md). The design spec says _what_ and _why_; this document says _where_ and _how_.

## 1. Overview

```mermaid
flowchart LR
  Seeds[Content/Seeds<br/>lexicon, pairs, texts] --> Pipeline[Pipeline (Python/uv)<br/>segment, PyThaiNLP check, TTS]
  Pipeline -->|RawPack.json| Annotator[Core CLI AnnotatePack<br/>tone rule engine]
  Annotator -->|Pack.json + ValidationReport.json| Packs[Client/public/ContentPacks/&lt;version&gt;]
  Packs --> Client[Client PWA (Vue 3)]
  Client <--> Core[Core (TypeScript)<br/>learner model, scheduler, generators]
  Client <--> IDB[(IndexedDB<br/>event log, settings, recordings)]
  Client -->|export JSON/CSV| Analysis[Pipeline analyze<br/>mixed-effects GLM]
```

- **Local-first.** The event log is the source of truth. The learner state is always derived from it: `LearnerModelUpdater.rebuildState(events)` on load, then `applyEvent` incrementally. Changing a model parameter and replaying the log reproduces a consistent state.
- **Core is UI-free.** Everything in `Packages/Core` is pure TypeScript, so a native client or a server can reuse it.
- **One rule engine for build and runtime.** The pipeline calls the same TypeScript `ToneRuleEngine` (`pnpm --dir Packages/Core run annotate`) that the app uses to explain tones. Content and explanations therefore cannot disagree.

## 2. Packages/Core modules

| Folder         | Responsibility                                                                                                                                                                                           | Design section |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `Content`      | Pack types, `ContentIndex` lookups, and `PackAnnotator`, which annotates seeds and validates references                                                                                                  | 4, 9           |
| `Script`       | Thai alphabet tables, `IpaParser`, `SyllableAnnotator` (spelling + IPA → syllable facts), and `ToneRuleEngine` (R1–R6)                                                                                   | M3             |
| `Math`         | Beta CDF/quantile, normal quantile, seeded RNG (FNV-1a hash + mulberry32)                                                                                                                                | —              |
| `Config`       | `MODEL_CONFIG_DEFAULT`: every tunable threshold in one place                                                                                                                                             | 5              |
| `LearnerModel` | `BetaEstimator`, `BktModel`, `ConfusionMatrix`, `FsrsGrader`, `VocabularyCardScheduler` (ts-fsrs), `DiagnosisEngine`, `LearnerState`, `LearnerStateView`                                                 | 3              |
| `Events`       | `LearningEvent` schema, `LearnerModelUpdater` (event → state), CSV export, day index                                                                                                                     | 7              |
| `Experiments`  | `ExperimentAssigner`: deterministic within-learner arm assignment by hash of (experiment, unit)                                                                                                          | 8              |
| `Modules`      | Task generators: `HvptTrialGenerator`, `VocabularyTaskGenerator`, `RuleExerciseGenerator`, `ReaderTextSelector`, `NewItemSelector`, `AudioCueResolver`, and `AnswerEventFactory` (answer → event fields) | M1–M4          |
| `Scheduler`    | `SessionPlanner`: time budget → five blocks; `Interleaver`                                                                                                                                               | 5              |
| `Assessment`   | `AssessmentBuilder`: the biweekly check, using held-out items and speakers                                                                                                                               | 6              |
| `Session`      | `StepEventBuilder`: turns steps and answers into `LearningEvent`s                                                                                                                                        | 7              |

### Class diagram (core flow)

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

| Folder / file               | Responsibility                                                                                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Services/LearnerStore.ts`  | App store. Loads the pack and the log, keeps `LearnerState` in sync, and handles settings and export/import. Only its `ui` object is reactive; the store itself is `markRaw`. |
| `Services/SessionRunner.ts` | Session state machine. Walks the steps, records events, and appends the closing block once. Its UI-facing `progress` is reactive (shallow arrays).                            |
| `Services/LocalDatabase.ts` | Dexie (IndexedDB) tables: `events`, `settings`, `recordings`                                                                                                                  |
| `Services/AudioPlayer.ts`   | Plays pack clips, with a `speechSynthesis` fallback whose pitch and rate vary per speaker. Handles the iOS first-tap unlock.                                                  |
| `Services/AudioRecorder.ts` | MediaRecorder with MIME fallback (`audio/mp4` on iOS)                                                                                                                         |
| `Services/FileTransfer.ts`  | Export via the Web Share API (mobile share sheet), falling back to a download                                                                                                 |
| `Components/Steps/*`        | One component per step type; `StepHost` dispatches by type                                                                                                                    |
| `Components/Common/*`       | Session shell, start gate (audio unlock), play button, option grid, feedback, sticky footer, tab bar / sidebar                                                                |
| `Components/Progress/*`     | Mastery-based progress: perception nodes with credible intervals, tone confusion matrix, rule BKT bars                                                                        |
| `Views/*`                   | Home, Session, Assessment, Progress, Settings                                                                                                                                 |
| `I18n/*`                    | vue-i18n messages (`En.ts` is the default, `Ja.ts` the localization)                                                                                                          |

Mobile considerations:

- safe-area insets and `100dvh`
- 48 px tap targets and `touch-action: manipulation`
- `font-size: 16px` on inputs, which stops iOS from zooming
- a sticky footer within thumb reach
- dark mode
- a PWA with a precached app shell and packs, and cache-first audio
- `vite --mode phone` serves HTTPS, which the microphone and the service worker need

Desktop considerations (`min-width: 1024px` and pointer devices):

- the tab bar becomes a left sidebar
- home, progress and settings use two columns; session screens stay in one focused column (max 760 px), with options in a multi-column grid
- keyboard shortcuts via `Services/KeyboardShortcuts.ts`:
  - `1`–`9` choose an option (`OptionGrid`) or a self-rating (speak card)
  - `Space` replays the step's main audio (`PlayButton hotkey`)
  - `Enter` continues (`StepFooter`) or reveals the answer (speak card)
- keys on focused inputs and buttons are left to the browser; key badges and a hint line appear only with `(hover: hover) and (pointer: fine)`

## 4. Sequence: one daily session

```mermaid
sequenceDiagram
  actor L as Learner
  participant V as SessionView
  participant S as LearnerStore
  participant P as SessionPlanner (Core)
  participant R as SessionRunner
  participant C as Step component
  participant DB as IndexedDB

  L->>V: Tap "Tap to begin" (unlocks audio)
  V->>S: createView(), readClock()
  V->>P: planSession(now, day, budget, sessionId, rng)
  P-->>V: SessionPlan (perception, review, new, integration)
  V->>R: new SessionRunner(steps) + startSession()
  R->>S: recordEvent(session-start)
  S->>DB: appendEvent
  loop each step
    R-->>C: current step
    L->>C: answer
    C->>R: submitAnswer(AnswerEventFactory.evaluate…(task, response), rtMs)
    R->>S: recordEvent(answer)
    S->>S: LearnerModelUpdater.applyEvent (Beta / BKT / FSRS / confusion / diagnosis)
    S->>DB: appendEvent
    C->>R: advanceStep()
  end
  R->>P: buildClosingSteps(day) (once, from the updated model)
  R->>S: recordEvent(session-end) → sessionsCompleted++
```

The assessment follows the same path with `isAssessment: true`. `LearnerModelUpdater` ignores such events for skill estimates and records only `lastAssessmentDay`.

## 5. Learner-model update rules (summary)

| Event                           | Updates                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HVPT answer                     | **Correct:** Beta evidence for every (target, distractor) pair node. **Error:** only the confused pair. Also updates the tone confusion matrix and the talker stage (advances at ≥80% over ≥20 trials).                                                                                           |
| Card answer (listen/read/chunk) | FSRS review with an auto grade (wrong → Again; hint or slow → Hard; fast → Easy; else Good) and the RT median per direction. Read cards also update the BKT of the lexeme's rule and letter nodes. Chunk cards update the BKT of their grammar node. Listen cards can add tone evidence (see §6). |
| Speak self-rating               | FSRS review with the self-rated grade                                                                                                                                                                                                                                                             |
| Rule answer                     | BKT update of the rule case (and the leader case)                                                                                                                                                                                                                                                 |
| Intro events                    | Mark a lexeme, letter, rule or card as introduced; intro-card creates FSRS cards                                                                                                                                                                                                                  |
| Reader finish / lookup          | Words read, lookups, texts read                                                                                                                                                                                                                                                                   |
| Diagnosis                       | After each card review, classify the lexeme's listen/read/speak pattern. A pattern is confirmed when seen on ≥ 2 distinct days.                                                                                                                                                                   |

## 6. Deviations and simplifications in v0.1

- **Tone evidence from vocabulary.** Listen-card (A) answers also count as tone-perception evidence when a tone neighbour of the target (same segments, different tone) is among the options. An error counts only when the chosen option is such a neighbour. This goes beyond the design. An analysis that needs HVPT-only evidence can filter events by `module`.
- **Long-vowel readiness.** The reader unlock condition "long vowels learned" is approximated by `rule:R3:live-mid` being introduced.
- **Boundary fading.** Design 5-3 bases fading on the boundary tap rate; v0.1 uses the dictionary lookup rate per word read (`unlock.boundaryOffTapRate`) instead.
- **Held-out items.** The sample pack has few assessment-only items. The tone section therefore reuses held-out minimal-pair sets with test-only speakers, and the recall section samples introduced words.
- **Audio.** On-device TTS is a development fallback with fake talker variability (pitch/rate). Real HVPT needs multiple natural or neural voices (`uv run learnthai build --tts azure`), and ideally recorded speakers.
- **Production rating.** Recordings are stored locally for later blind rating; automatic pronunciation scoring is a stage-2 item (M5).
- **Stage-2 modules.** M5 (production feedback), M6 (conversation) and the thin API are not implemented.

## 7. Tests

- `Packages/Core/Tests`:
  - the rule engine (R1–R6 tables)
  - pack annotation
  - math utilities
  - learner-model parts
  - generators
  - a multi-day integration test: replay determinism, assessment isolation, the script unlock, the daily new-word cap, and non-empty rule examples
- `Packages/Client/Tests`: the store and runner against the real pack with in-memory IndexedDB, covering persistence and reload, export/import idempotence, and reset.
- `Packages/Client/E2e/ResponsiveSmoke.mjs`: Playwright with iPhone 13 and Pixel 7 emulation (tapping) and a 1366×768 desktop (keyboard only). Each target runs three sessions. The script checks for horizontal overflow and console errors, reports steps the keyboard could not drive, and saves screenshots to `E2e/Screenshots/`.
- `Packages/Client/Tests/KeyboardShortcuts.test.ts`: digit mapping, and passing keys through to native controls.
- `Pipeline/Tests`: seed loading, segmentation, tone cross-check and the raw-pack builder.
