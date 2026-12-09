/*
 * FLASH V10 — FSRS-7 reference-equation engine (34 parameters).
 *
 * Equations follow the Open Spaced Repetition FSRS-7 specification and the
 * public ts-fsrs FSRS7Model contract. This is a standalone JavaScript port,
 * NOT the official Rust crate, WASM build, or ts-fsrs package.
 *
 * References:
 * https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
 * https://open-spaced-repetition.github.io/ts-fsrs/guide/model/fsrs-7
 * https://open-spaced-repetition.github.io/ts-fsrs/guide/quick-start
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_FSRS7 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 'FSRS-7.0.0-JS-reference-equations';
  const MODEL_VERSION = 'FSRS-7';
  const DEFAULT_WEIGHTS = Object.freeze([
    0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0.0, 1.3826,
    0.7024, 0.5999, 0.8146, 0.6398, 1.0, 1.3207, 0.6707, 3.8668, 0.4416, 0.0934,
    1.8631, 0.6162, 1.0869, 0.1567, 0.0801, 0.2421, 0.9464, 0.1433, 0.7145,
    0.0, 0.5667, 0.3734, 0.5333, 0.3048
  ]);
  const STABILITY_MIN = 0.0001;
  const STABILITY_MAX = 36500;
  const DIFFICULTY_MIN = 1;
  const DIFFICULTY_MAX = 10;
  const MAX_INTERVAL = 36500;
  const EPSILON = 1e-5;
  const f32 = Math.fround;
  const round8 = value => Math.round((Number(value) + Number.EPSILON) * 1e8) / 1e8;

  function clamp(value, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.min(max, Math.max(min, number));
  }

  function checkWeights(weights = DEFAULT_WEIGHTS) {
    if (!Array.isArray(weights) && !ArrayBuffer.isView(weights)) throw new TypeError('FSRS-7 requires an array of 34 weights.');
    if (weights.length !== 34 || Array.from(weights).some(value => !Number.isFinite(Number(value)))) {
      throw new RangeError('FSRS-7 requires exactly 34 finite weights. FSRS-6 weights cannot be reused.');
    }
    const w = Array.from(weights, Number);
    if (!(w[25] > 0) || !(w[26] > 0) || !(w[27] > 0) || !(w[28] > 0)
      || w[0] > w[1] || w[1] > w[2] || w[2] > w[3] || w[25] > w[26]) {
      throw new RangeError('FSRS-7 weights violate model constraints (initial stability order, positive curve and mixture coefficients).');
    }
    return weights;
  }

  function normalizeState(memory) {
    if (memory == null) return null;
    const slow = Number(memory.stability);
    const fast = Number(memory.stabilityFast);
    const difficulty = Number(memory.difficulty);
    if (!Number.isFinite(slow) || !Number.isFinite(fast) || !Number.isFinite(difficulty)
      || slow <= 0 || fast <= 0 || difficulty <= 0) {
      throw new TypeError('An FSRS-7 memory state requires finite positive stability, stabilityFast, and difficulty. Rebuild it from the complete review history; do not synthesize the fast trace.');
    }
    return {
      stability: clamp(slow, STABILITY_MIN, STABILITY_MAX),
      stabilityFast: clamp(fast, STABILITY_MIN, STABILITY_MAX),
      difficulty: clamp(difficulty, DIFFICULTY_MIN, DIFFICULTY_MAX)
    };
  }

  function rawInitialDifficulty(grade, weights = DEFAULT_WEIGHTS) {
    checkWeights(weights);
    const g = clamp(Math.floor(Number(grade) || 1), 1, 4);
    return Number(weights[4]) - Math.exp(Number(weights[5]) * (g - 1)) + 1;
  }

  function initialState(grade, weights = DEFAULT_WEIGHTS) {
    checkWeights(weights);
    const g = clamp(Math.floor(Number(grade) || 1), 1, 4);
    const slow = clamp(weights[g - 1], STABILITY_MIN, STABILITY_MAX);
    return {
      stability: round8(slow),
      stabilityFast: round8(clamp(0.8 * slow, STABILITY_MIN, STABILITY_MAX)),
      difficulty: round8(clamp(rawInitialDifficulty(g, weights), DIFFICULTY_MIN, DIFFICULTY_MAX)),
      retrievability: null,
      fastRetrievability: null
    };
  }

  function curve(memory, elapsedDays, weights = DEFAULT_WEIGHTS) {
    checkWeights(weights);
    const state = normalizeState(memory);
    if (!state) return { fast: 1 - EPSILON, slow: 1 - EPSILON, fastWeight: 0, slowWeight: 1, retrievability: 1 - EPSILON, derivative: 0 };
    const t = Math.max(0, Number(elapsedDays) || 0);
    const { stability: slow, stabilityFast: fast, difficulty } = state;

    const dFast = -clamp(weights[23] * Math.pow(fast, weights[33] - 0.3), 0.01, 0.95);
    const fFast = Math.exp(Math.min(Math.log(weights[25]) / dFast, 60)) - 1;
    const baseFast = Math.max(1e-12, 1 + fFast * t / fast);
    const rFast = Math.pow(baseFast, dFast);
    const drFast = dFast * (fFast / fast) * Math.pow(baseFast, dFast - 1);

    const dSlow = -clamp(weights[24], 0.01, 0.95);
    const fSlow = (Math.pow(weights[26], 1 / dSlow) - 1) * Math.exp((difficulty - 5) * (weights[32] - 0.3));
    const baseSlow = Math.max(1e-12, 1 + fSlow * t / slow);
    const rSlow = Math.pow(baseSlow, dSlow);
    const drSlow = dSlow * (fSlow / slow) * Math.pow(baseSlow, dSlow - 1);

    const fastWeight = weights[27] * Math.pow(fast, -weights[29]);
    const slowWeight = weights[28] * Math.pow(slow, weights[30]) * Math.exp((difficulty - 5) * (weights[31] - 0.5));
    const totalWeight = fastWeight + slowWeight;
    const mixture = totalWeight > 0
      ? (fastWeight * rFast + slowWeight * rSlow) / totalWeight
      : rSlow;
    const retrievability = clamp(mixture * (1 - 2 * EPSILON) + EPSILON, EPSILON, 1 - EPSILON);
    const derivative = totalWeight > 0
      ? ((fastWeight * drFast + slowWeight * drSlow) / totalWeight) * (1 - 2 * EPSILON)
      : drSlow * (1 - 2 * EPSILON);
    return { fast: rFast, slow: rSlow, fastWeight, slowWeight, retrievability, derivative };
  }

  function retrievability(memory, elapsedDays, weights = DEFAULT_WEIGHTS) {
    if (typeof memory === 'number') {
      throw new TypeError('FSRS-7 retrievability requires {stability, stabilityFast, difficulty}; a single FSRS-6 stability is not enough.');
    }
    return curve(memory, elapsedDays, weights).retrievability;
  }

  function lapseStability(value, recall, offset, weights) {
    const result = weights[offset + 3]
      * (Math.pow(value + 1, weights[offset + 4]) - 1)
      * Math.exp((1 - recall) * weights[offset + 5]);
    return Math.min(value, result);
  }

  function updateTrace(value, recall, grade, offset, difficulty, weights) {
    const lapse = lapseStability(value, recall, offset, weights);
    if (grade === 1) return lapse;
    const hard = grade === 2 ? weights[offset + 6] : 1;
    const easy = grade === 4 ? weights[offset + 7] : 1;
    const increase = value * (
      1 + Math.exp(weights[offset] - 1.5)
      * (11 - difficulty)
      * Math.pow(value, -weights[offset + 1])
      * (Math.exp((1 - recall) * weights[offset + 2]) - 1)
      * hard * easy
    );
    return Math.max(lapse, increase);
  }

  function step(memory, grade, elapsedDays, weights = DEFAULT_WEIGHTS, retrievabilityOverride = null) {
    checkWeights(weights);
    const g = Number(grade);
    if (![1, 2, 3, 4].includes(g)) throw new RangeError('FSRS grade must be from 1 to 4.');
    const previous = normalizeState(memory);
    if (!previous) return initialState(g, weights);

    const t = Math.max(0, Number(elapsedDays) || 0);
    const curveValues = curve(previous, t, weights);
    // The optional override affects the mixed slow trace and difficulty only.
    // The fast trace always consumes its raw component retrievability.
    const slowRecall = retrievabilityOverride == null
      ? curveValues.retrievability
      : clamp(retrievabilityOverride, EPSILON, 1 - EPSILON);
    const slowNext = updateTrace(previous.stability, slowRecall, g, 7, previous.difficulty, weights);
    let fastNext = updateTrace(previous.stabilityFast, curveValues.fast, g, 15, previous.difficulty, weights);
    const boundedSlow = clamp(slowNext, STABILITY_MIN, STABILITY_MAX);
    if (g === 1) fastNext = Math.min(fastNext, 0.8 * slowNext);
    const boundedFast = clamp(fastNext, STABILITY_MIN, STABILITY_MAX);

    const lapseFactor = g === 1 ? slowRecall + 0.1 : 1;
    const deltaDifficulty = -weights[6] * (g - 3) * lapseFactor;
    const rawDifficulty = previous.difficulty + ((10 - previous.difficulty) / 9) * deltaDifficulty;
    const initialEasy = rawInitialDifficulty(4, weights); // deliberately unclamped
    const difficultyNext = clamp(0.01 * initialEasy + 0.99 * rawDifficulty, DIFFICULTY_MIN, DIFFICULTY_MAX);

    return {
      stability: round8(boundedSlow),
      stabilityFast: round8(boundedFast),
      difficulty: round8(difficultyNext),
      retrievability: slowRecall,
      fastRetrievability: curveValues.fast
    };
  }

  function nextInterval(memory, desiredRetention = 0.9, weights = DEFAULT_WEIGHTS, maximumInterval = MAX_INTERVAL) {
    checkWeights(weights);
    const state = normalizeState(memory);
    if (!state) return 0;
    const requestedTarget = Number(desiredRetention);
    if (!Number.isFinite(requestedTarget) || !(requestedTarget > 0 && requestedTarget < 1)) {
      throw new RangeError('FSRS-7 desired retention must be finite and strictly between 0 and 1.');
    }
    const target = clamp(requestedTarget, 0.0001, 0.9999);
    const max = clamp(maximumInterval, 0.0001, MAX_INTERVAL);
    if (target >= 0.9999) return 0;
    if (curve(state, max, weights).retrievability > target) return max;
    if (curve(state, 0, weights).retrievability <= target) return 0;

    // Seven bounded Newton updates in log-time, then a bisection fallback.
    let low = Math.log(1e-8);
    let high = Math.log(max);
    const seed = Math.min(max, Math.max(1e-8, state.stability * Math.max(0.01, (1 / target) - 1)));
    let y = clamp(Math.log(seed), low, high);
    let t = Math.exp(y);
    for (let i = 0; i < 7; i += 1) {
      const current = curve(state, t, weights);
      if (current.retrievability > target) low = y;
      else high = y;
      const derivativeLog = current.derivative * t;
      let candidate = derivativeLog !== 0 ? y - (current.retrievability - target) / derivativeLog : NaN;
      if (!Number.isFinite(candidate) || candidate <= low || candidate >= high) candidate = (low + high) / 2;
      y = candidate;
      t = Math.exp(y);
    }
    if (Math.abs(curve(state, t, weights).retrievability - target) > 0.001) {
      for (let i = 0; i < 72; i += 1) {
        y = (low + high) / 2;
        t = Math.exp(y);
        if (curve(state, t, weights).retrievability > target) low = y;
        else high = y;
      }
      y = (low + high) / 2;
      t = Math.exp(y);
    }
    return clamp(round8(t), 0, max);
  }

  function nextStates(memory, elapsedDays, desiredRetention = 0.9, weights = DEFAULT_WEIGHTS, retrievabilityOverride = null) {
    const make = grade => {
      const state = step(memory, grade, elapsedDays, weights, retrievabilityOverride);
      return { ...state, interval: nextInterval(state, desiredRetention, weights) };
    };
    return { again: make(1), hard: make(2), good: make(3), easy: make(4) };
  }

  // Anki-compatible integer-day fuzz bounds are shared across FSRS models.
  function rustRoundUnsigned(value) { return Math.max(0, Math.floor(Number(value) + 0.5)); }
  function fuzzDelta(interval) {
    const value = Number(interval);
    if (value < 2.5) return 0;
    let delta = 1;
    delta += 0.15 * Math.max(0, Math.min(value, 7) - 2.5);
    delta += 0.10 * Math.max(0, Math.min(value, 20) - 7);
    delta += 0.05 * Math.max(0, value - 20);
    return delta;
  }
  function fuzzBounds(interval) {
    const value = Number(interval);
    const delta = fuzzDelta(value);
    return [rustRoundUnsigned(value - delta), rustRoundUnsigned(value + delta)];
  }
  function constrainedFuzzBounds(interval, minimum = 1, maximum = MAX_INTERVAL) {
    const max = Math.max(1, Math.floor(maximum));
    const min = Math.max(0, Math.min(max, Math.floor(minimum)));
    const bounded = clamp(Number(interval) || 1, min, max);
    let [lower, upper] = fuzzBounds(bounded);
    lower = Math.max(min, Math.min(max, lower));
    upper = Math.max(min, Math.min(max, upper));
    if (upper === lower && upper > 2 && upper < max) upper = lower + 1;
    return [lower, upper];
  }
  function minimumReviewFuzzInterval(interval, previousInterval, maximum = MAX_INTERVAL) {
    const rounded = rustRoundUnsigned(interval);
    const previous = Math.max(0, Math.floor(previousInterval || 0));
    const [, upper] = constrainedFuzzBounds(interval, 1, maximum);
    if (rounded > previous) return previous + 1;
    if (previous <= upper) return previous;
    return 0;
  }
  function applyFuzz(interval, minimum = 1, maximum = MAX_INTERVAL, fuzzFactor = 0.5) {
    const max = Math.max(1, Math.floor(maximum));
    const min = Math.max(0, Math.min(max, Math.floor(minimum)));
    const [lower, upper] = constrainedFuzzBounds(interval, min, max);
    const factor = clamp(fuzzFactor, 0, 0.99999994);
    return Math.floor(lower + factor * (1 + upper - lower));
  }

  return Object.freeze({
    VERSION, MODEL_VERSION, DEFAULT_WEIGHTS, STABILITY_MIN, STABILITY_MAX,
    DIFFICULTY_MIN, DIFFICULTY_MAX, MAX_INTERVAL, EPSILON,
    checkWeights, normalizeState, rawInitialDifficulty, initialState,
    curve, retrievability, lapseStability, updateTrace, step, nextInterval,
    nextStates, clamp, round8, rustRoundUnsigned, fuzzDelta, fuzzBounds,
    constrainedFuzzBounds, minimumReviewFuzzInterval, applyFuzz
  });
});
