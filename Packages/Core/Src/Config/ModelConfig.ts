/**
 * Tunable thresholds of the learner model and scheduler; provisional values from design v0.1, to be calibrated from logs.
 * @packageDocumentation
 */

/** All tunable parameters. */
export interface ModelConfig {
  /** Beta estimator for perception nodes (4-3). */
  perception: {
    /** Daily decay factor applied to evidence. */
    dailyDecay: number;
    /** Minimum posterior mean for mastery. */
    masteryMean: number;
    /** Minimum lower bound of the 90% credible interval for mastery. */
    masteryLowerBound: number;
    /** Minimum raw trials for mastery. */
    masteryMinTrials: number;
    /** Accuracy needed on the current talker set to add talkers. */
    talkerAdvanceAccuracy: number;
    /** Trials needed on the current talker set before adding talkers. */
    talkerAdvanceMinTrials: number;
    /** Train-speaker counts per talker stage; Infinity = all. */
    talkerStageSizes: number[];
    /** Share of mastered nodes mixed into HVPT blocks. */
    masteredMixRatio: number;
  };
  /** BKT defaults (4-4). */
  bkt: {
    /** Initial knowledge probability. */
    pInit: number;
    /** Learning (transit) probability. */
    pLearn: number;
    /** Slip probability. */
    pSlip: number;
    /** Guess probability. */
    pGuess: number;
    /** Probability regarded as mastered. */
    masteryThreshold: number;
  };
  /** Automatic FSRS grading (4-2). */
  grading: {
    /** RT above median times this is Hard. */
    hardRtRatio: number;
    /** RT below median times this is Easy. */
    easyRtRatio: number;
    /** Minimum RT samples before RT-based grading kicks in. */
    minRtSamples: number;
    /** RT samples kept per card kind. */
    rtWindow: number;
  };
  /** FSRS desired retention. */
  desiredRetention: number;
  /** Diagnosis (4-5). */
  diagnosis: {
    /** Recent accuracy at or above this is "high". */
    highAccuracy: number;
    /** Recent accuracy below this is "low". */
    lowAccuracy: number;
    /** Reviews per direction needed before diagnosing. */
    minReviews: number;
    /** Distinct days a pattern must appear on to be confirmed. */
    confirmDays: number;
  };
  /** Session scheduling (5-2). */
  scheduling: {
    /** New words per day. */
    newWordsPerDay: number;
    /** Stop new items when overdue reviews exceed daily review capacity times this. */
    backlogStopRatio: number;
    /** Average seconds per HVPT trial. */
    secondsPerHvptTrial: number;
    /** Average seconds per review card. */
    secondsPerReview: number;
    /** Average seconds per new word (introduction + first cards). */
    secondsPerNewWord: number;
    /** Average seconds per letter or rule introduction. */
    secondsPerNewScriptItem: number;
    /** Average seconds per rule exercise. */
    secondsPerRuleExercise: number;
    /** HVPT block size bounds. */
    hvptBlockMin: number;
    /** HVPT block size bounds. */
    hvptBlockMax: number;
  };
  /** Unlock conditions (5-3). */
  unlock: {
    /** Sessions before the script module opens. */
    scriptAfterSessions: number;
    /** BKT needed on every rule of a word to hide its phonetic transcription. */
    phoneticHideBkt: number;
    /** Read-card stability (days) needed to hide the phonetic transcription. */
    phoneticHideStabilityDays: number;
    /** Known words needed for the graded reader. */
    readerKnownWords: number;
    /** Stability (days) for a word to count as known. */
    knownWordStabilityDays: number;
    /** Words read before boundaries default to off. */
    boundaryOffWordsRead: number;
    /** Maximum lookup-tap rate for boundaries to default to off. */
    boundaryOffTapRate: number;
    /** Known words needed for task conversation (stage 2). */
    conversationKnownWords: number;
  };
  /** Reader text selection (M4). */
  reader: {
    /** Preferred known-word coverage range. */
    coverageMin: number;
    /** Preferred known-word coverage range. */
    coverageMax: number;
  };
  /** Assessment cadence (8-1). */
  assessment: {
    /** Days between assessments. */
    intervalDays: number;
    /** Words must have been learned at least this many days ago for delayed recall. */
    delayedRecallMinAgeDays: number;
    /** Exclude words reviewed within this many days. */
    delayedRecallQuietDays: number;
  };
}

/** Default configuration (provisional values from the design document). */
export const MODEL_CONFIG_DEFAULT: ModelConfig = {
  perception: {
    dailyDecay: 0.97,
    masteryMean: 0.8,
    masteryLowerBound: 0.7,
    masteryMinTrials: 20,
    talkerAdvanceAccuracy: 0.8,
    talkerAdvanceMinTrials: 20,
    talkerStageSizes: [2, 4, Number.POSITIVE_INFINITY],
    masteredMixRatio: 0.2,
  },
  bkt: { pInit: 0.1, pLearn: 0.15, pSlip: 0.1, pGuess: 0.2, masteryThreshold: 0.95 },
  grading: { hardRtRatio: 2, easyRtRatio: 0.5, minRtSamples: 5, rtWindow: 50 },
  desiredRetention: 0.9,
  diagnosis: { highAccuracy: 0.8, lowAccuracy: 0.6, minReviews: 2, confirmDays: 2 },
  scheduling: {
    newWordsPerDay: 7,
    backlogStopRatio: 1.5,
    secondsPerHvptTrial: 7,
    secondsPerReview: 10,
    secondsPerNewWord: 40,
    secondsPerNewScriptItem: 45,
    secondsPerRuleExercise: 12,
    hvptBlockMin: 10,
    hvptBlockMax: 40,
  },
  unlock: {
    scriptAfterSessions: 2,
    phoneticHideBkt: 0.9,
    phoneticHideStabilityDays: 7,
    readerKnownWords: 150,
    knownWordStabilityDays: 7,
    boundaryOffWordsRead: 5000,
    boundaryOffTapRate: 0.1,
    conversationKnownWords: 300,
  },
  reader: { coverageMin: 0.95, coverageMax: 0.98 },
  assessment: { intervalDays: 14, delayedRecallMinAgeDays: 14, delayedRecallQuietDays: 3 },
};
