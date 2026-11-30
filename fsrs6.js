/*
 * FLASH — port navigateur du modèle FSRS-6 utilisé par Anki (crate fsrs 6.6.2).
 * Formules: src/model.rs, modèle 21 poids, calculs en précision JS double.
 * La couche de transitions Anki (New/Learning/Review/Relearning) est dans app.js.
 * Aucune dépendance réseau; utilisable hors ligne.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_FSRS6 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 'FSRS-6.6.2-JS';
  const DEFAULT_WEIGHTS = Object.freeze([
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001,
    1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014,
    1.8729, 0.5425, 0.0912, 0.0658, 0.1542
  ]);
  const STABILITY_MIN = 0.001;
  const STABILITY_MAX = 36500;
  const DIFFICULTY_MIN = 1;
  const DIFFICULTY_MAX = 10;
  const MAX_INTERVAL = 36500;
  const DECAY = -DEFAULT_WEIGHTS[20];
  const FACTOR = Math.exp(Math.log(0.9) / DECAY) - 1;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function retrievability(stability, elapsedDays) {
    const s = clamp(Number(stability) || STABILITY_MIN, STABILITY_MIN, STABILITY_MAX);
    const t = Math.max(0, Number(elapsedDays) || 0);
    return Math.pow(1 + (t / s) * FACTOR, DECAY);
  }

  function nextInterval(stability, desiredRetention = 0.9) {
    const retention = clamp(Number(desiredRetention) || 0.9, 0.7, 0.97);
    const s = clamp(Number(stability) || STABILITY_MIN, STABILITY_MIN, STABILITY_MAX);
    const interval = (s / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
    return clamp(Number.isFinite(interval) ? interval : 1, 0, MAX_INTERVAL);
  }

  function initialStability(grade, weights = DEFAULT_WEIGHTS) {
    return clamp(weights[grade - 1], STABILITY_MIN, STABILITY_MAX);
  }

  function initialDifficulty(grade, weights = DEFAULT_WEIGHTS) {
    return clamp(weights[4] - Math.exp(weights[5] * (grade - 1)) + 1, DIFFICULTY_MIN, DIFFICULTY_MAX);
  }

  // One exact FSRS-6 memory-state step, matching model.rs::step().
  function step(memory, grade, elapsedDays, weights = DEFAULT_WEIGHTS) {
    if (![1, 2, 3, 4].includes(grade)) throw new RangeError('FSRS grade must be from 1 to 4.');
    const oldS = clamp(Number(memory?.stability) || 0, STABILITY_MIN, STABILITY_MAX);
    const oldD = clamp(Number(memory?.difficulty) || 0, DIFFICULTY_MIN, DIFFICULTY_MAX);

    // Anki/FSRS initializes memory on the first review from the selected grade.
    if (!(Number(memory?.stability) > 0) || !(Number(memory?.difficulty) > 0)) {
      return {
        stability: initialStability(grade, weights),
        difficulty: initialDifficulty(grade, weights),
        retrievability: null
      };
    }

    const t = Math.max(0, Number(elapsedDays) || 0);
    const r = retrievability(oldS, t);
    let newS;
    if (t === 0) {
      const sinc = Math.exp(weights[17] * (grade - 3 + weights[18])) * Math.pow(oldS, -weights[19]);
      newS = oldS * (grade >= 2 ? Math.max(sinc, 1) : sinc);
    } else if (grade === 1) {
      const afterFailure = weights[11]
        * Math.pow(oldD, -weights[12])
        * (Math.pow(oldS + 1, weights[13]) - 1)
        * Math.exp((1 - r) * weights[14]);
      const minimumAfterFailure = oldS / Math.exp(weights[17] * weights[18]);
      newS = Math.min(afterFailure, minimumAfterFailure);
    } else {
      const hardPenalty = grade === 2 ? weights[15] : 1;
      const easyBonus = grade === 4 ? weights[16] : 1;
      newS = oldS * (
        Math.exp(weights[8])
        * (11 - oldD)
        * Math.pow(oldS, -weights[9])
        * (Math.exp((1 - r) * weights[10]) - 1)
        * hardPenalty
        * easyBonus
        + 1
      );
    }

    const deltaD = -weights[6] * (grade - 3);
    const dampedD = deltaD * (10 - oldD) / 9;
    const rawD = oldD + dampedD;
    const easyInitialDifficulty = initialDifficulty(4, weights);
    const newD = clamp(weights[7] * (easyInitialDifficulty - rawD) + rawD, DIFFICULTY_MIN, DIFFICULTY_MAX);

    return {
      stability: clamp(Number.isFinite(newS) ? newS : STABILITY_MIN, STABILITY_MIN, STABILITY_MAX),
      difficulty: newD,
      retrievability: r
    };
  }

  function nextStates(memory, elapsedDays, desiredRetention = 0.9, weights = DEFAULT_WEIGHTS) {
    const make = grade => {
      const state = step(memory, grade, elapsedDays, weights);
      return { ...state, interval: nextInterval(state.stability, desiredRetention) };
    };
    return { again: make(1), hard: make(2), good: make(3), easy: make(4) };
  }

  // The interval fuzz bounds and lower-bound logic are ported from Anki's
  // scheduler/states/fuzz.rs. The random factor is supplied by the caller so
  // it can be persisted in the review log and reproduced later.
  function fuzzDelta(interval) {
    if (interval < 2.5) return 0;
    let delta = 1;
    delta += 0.15 * Math.max(0, Math.min(interval, 7) - 2.5);
    delta += 0.10 * Math.max(0, Math.min(interval, 20) - 7);
    delta += 0.05 * Math.max(0, interval - 20);
    return delta;
  }

  function fuzzBounds(interval) {
    const delta = fuzzDelta(interval);
    return [Math.round(interval - delta), Math.round(interval + delta)];
  }

  function constrainedFuzzBounds(interval, minimum = 1, maximum = MAX_INTERVAL) {
    const max = Math.max(1, Math.floor(maximum));
    const min = clamp(Math.floor(minimum), 0, max);
    const boundedInterval = clamp(Number(interval) || 1, min, max);
    let [lower, upper] = fuzzBounds(boundedInterval);
    lower = clamp(lower, min, max);
    upper = clamp(upper, min, max);
    if (upper === lower && upper > 2 && upper < max) upper = lower + 1;
    return [lower, upper];
  }

  function minimumReviewFuzzInterval(interval, previousInterval, maximum = MAX_INTERVAL) {
    const rounded = Math.round(interval);
    const previous = Math.max(0, Math.floor(previousInterval || 0));
    const [, upper] = constrainedFuzzBounds(interval, 1, maximum);
    if (rounded > previous) return previous + 1;
    if (previous <= upper) return previous;
    return 0;
  }

  function applyFuzz(interval, minimum = 1, maximum = MAX_INTERVAL, fuzzFactor = 0.5) {
    const max = Math.max(1, Math.floor(maximum));
    const min = clamp(Math.floor(minimum), 0, max);
    const [lower, upper] = constrainedFuzzBounds(interval, min, max);
    const factor = clamp(Number(fuzzFactor) || 0, 0, 0.999999999);
    return Math.floor(lower + factor * (1 + upper - lower));
  }

  return Object.freeze({
    VERSION, DEFAULT_WEIGHTS, STABILITY_MIN, STABILITY_MAX, DIFFICULTY_MIN,
    DIFFICULTY_MAX, MAX_INTERVAL, DECAY, FACTOR, clamp, retrievability,
    nextInterval, initialStability, initialDifficulty, step, nextStates,
    fuzzDelta, fuzzBounds, constrainedFuzzBounds,
    minimumReviewFuzzInterval, applyFuzz
  });
});
