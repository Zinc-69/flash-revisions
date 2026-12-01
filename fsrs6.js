/*
 * FLASH V7 — JavaScript scalar port of the FSRS-6.6.2 model equations.
 *
 * Reference: https://github.com/open-spaced-repetition/fsrs-rs/tree/v6.6.2
 * Values are rounded through IEEE-754 binary32 at the model-operation
 * boundaries to follow the Rust crate's f32 scalar implementation more
 * closely than a normal JavaScript double-precision port.
 *
 * This is not the compiled Rust crate and cannot promise bit-for-bit parity:
 * JavaScript's Math exp/log/pow implementation can differ by a few ULPs.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_FSRS6 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 'FSRS-6.6.2-JS-f32';
  const f32 = Math.fround;
  const add = (a, b) => f32(f32(a) + f32(b));
  const sub = (a, b) => f32(f32(a) - f32(b));
  const mul = (a, b) => f32(f32(a) * f32(b));
  const div = (a, b) => f32(f32(a) / f32(b));
  const exp = value => f32(Math.exp(f32(value)));
  const log = value => f32(Math.log(f32(value)));
  const pow = (base, exponent) => f32(Math.pow(f32(base), f32(exponent)));

  const DEFAULT_WEIGHTS = Object.freeze([
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001,
    1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014,
    1.8729, 0.5425, 0.0912, 0.0658, 0.1542
  ].map(f32));
  const STABILITY_MIN = f32(0.001);
  const STABILITY_MAX = f32(36500);
  const DIFFICULTY_MIN = f32(1);
  const DIFFICULTY_MAX = f32(10);
  const MAX_INTERVAL = 36500;
  const DECAY = f32(-DEFAULT_WEIGHTS[20]);
  const FACTOR = sub(exp(div(log(0.9), DECAY)), 1);

  function clamp(value, min, max) {
    return f32(Math.min(max, Math.max(min, f32(value))));
  }

  function forgettingCurveFactor(weights = DEFAULT_WEIGHTS) {
    const decay = f32(-weights[20]);
    return { decay, factor: sub(exp(div(log(0.9), decay)), 1) };
  }

  function retrievability(stability, elapsedDays, weights = DEFAULT_WEIGHTS) {
    const s = clamp(Number(stability) || STABILITY_MIN, STABILITY_MIN, STABILITY_MAX);
    const t = Math.max(0, f32(Number(elapsedDays) || 0));
    const { decay, factor } = forgettingCurveFactor(weights);
    const ratio = div(t, s);
    const base = add(mul(ratio, factor), 1);
    return pow(base, decay);
  }

  function nextInterval(stability, desiredRetention = 0.9, weights = DEFAULT_WEIGHTS) {
    const retention = clamp(Number(desiredRetention) || 0.9, 0.7, 0.97);
    const s = clamp(Number(stability) || STABILITY_MIN, STABILITY_MIN, STABILITY_MAX);
    const { decay, factor } = forgettingCurveFactor(weights);
    const retentionPower = pow(retention, div(1, decay));
    const interval = mul(div(s, factor), sub(retentionPower, 1));
    return clamp(Number.isFinite(interval) ? interval : 1, 0, MAX_INTERVAL);
  }

  function initialStability(grade, weights = DEFAULT_WEIGHTS) {
    const rating = Math.max(1, Math.min(4, Math.floor(Number(grade) || 1)));
    return clamp(weights[rating - 1], STABILITY_MIN, STABILITY_MAX);
  }

  function rawInitialDifficulty(grade, weights = DEFAULT_WEIGHTS) {
    const rating = Math.max(1, Math.min(4, Math.floor(Number(grade) || 1)));
    const exponent = mul(weights[5], rating - 1);
    return add(sub(weights[4], exp(exponent)), 1);
  }

  function initialDifficulty(grade, weights = DEFAULT_WEIGHTS) {
    return clamp(rawInitialDifficulty(grade, weights), DIFFICULTY_MIN, DIFFICULTY_MAX);
  }

  function stabilityAfterSuccess(lastS, lastD, retrievability, grade, weights = DEFAULT_WEIGHTS) {
    const hardPenalty = grade === 2 ? weights[15] : f32(1);
    const easyBonus = grade === 4 ? weights[16] : f32(1);
    let growth = exp(weights[8]);
    growth = mul(growth, sub(11, lastD));
    growth = mul(growth, pow(lastS, f32(-weights[9])));
    growth = mul(growth, sub(exp(mul(sub(1, retrievability), weights[10])), 1));
    growth = mul(growth, hardPenalty);
    growth = mul(growth, easyBonus);
    return mul(lastS, add(growth, 1));
  }

  function stabilityAfterFailure(lastS, lastD, retrievability, weights = DEFAULT_WEIGHTS) {
    let value = mul(weights[11], pow(lastD, f32(-weights[12])));
    value = mul(value, sub(pow(add(lastS, 1), weights[13]), 1));
    value = mul(value, exp(mul(sub(1, retrievability), weights[14])));
    const minimum = div(lastS, exp(mul(weights[17], weights[18])));
    return Math.min(value, minimum);
  }

  function stabilityShortTerm(lastS, grade, weights = DEFAULT_WEIGHTS) {
    const factor = mul(
      exp(mul(weights[17], add(sub(grade, 3), weights[18]))),
      pow(lastS, f32(-weights[19]))
    );
    return mul(lastS, grade >= 2 ? Math.max(factor, 1) : factor);
  }

  function step(memory, grade, elapsedDays, weights = DEFAULT_WEIGHTS) {
    if (![1, 2, 3, 4].includes(grade)) throw new RangeError('FSRS grade must be from 1 to 4.');
    const hasMemory = Number(memory?.stability) > 0 && Number(memory?.difficulty) > 0;
    if (!hasMemory) {
      return {
        stability: initialStability(grade, weights),
        difficulty: initialDifficulty(grade, weights),
        retrievability: null
      };
    }

    const oldS = clamp(memory.stability, STABILITY_MIN, STABILITY_MAX);
    const oldD = clamp(memory.difficulty, DIFFICULTY_MIN, DIFFICULTY_MAX);
    const t = Math.max(0, f32(Number(elapsedDays) || 0));
    const r = retrievability(oldS, t, weights);

    const stabilityAfterSuccessValue = stabilityAfterSuccess(oldS, oldD, r, grade, weights);
    const stabilityAfterFailureValue = stabilityAfterFailure(oldS, oldD, r, weights);
    const stabilityShortTermValue = stabilityShortTerm(oldS, grade, weights);
    let newS = grade === 1 ? stabilityAfterFailureValue : stabilityAfterSuccessValue;
    if (t === 0) newS = stabilityShortTermValue;

    // model.rs::next_difficulty() + mean_reversion().
    const deltaD = mul(f32(-weights[6]), sub(grade, 3));
    const damping = div(mul(sub(10, oldD), deltaD), 9);
    const rawD = add(oldD, damping);
    // Anki's mean_reversion uses the *unclamped* initial Easy difficulty;
    // clamping it here changes every later difficulty transition.
    const easyInitialDifficulty = rawInitialDifficulty(4, weights);
    const newD = clamp(add(mul(weights[7], sub(easyInitialDifficulty, rawD)), rawD), DIFFICULTY_MIN, DIFFICULTY_MAX);

    return {
      stability: clamp(Number.isFinite(newS) ? newS : STABILITY_MIN, STABILITY_MIN, STABILITY_MAX),
      difficulty: newD,
      retrievability: r
    };
  }

  function nextStates(memory, elapsedDays, desiredRetention = 0.9, weights = DEFAULT_WEIGHTS) {
    const make = grade => {
      const state = step(memory, grade, elapsedDays, weights);
      return { ...state, interval: nextInterval(state.stability, desiredRetention, weights) };
    };
    return { again: make(1), hard: make(2), good: make(3), easy: make(4) };
  }

  function fuzzDelta(interval) {
    const value = f32(interval);
    if (value < 2.5) return f32(0);
    let delta = f32(1);
    delta = add(delta, mul(0.15, Math.max(0, sub(Math.min(value, 7), 2.5))));
    delta = add(delta, mul(0.10, Math.max(0, sub(Math.min(value, 20), 7))));
    delta = add(delta, mul(0.05, Math.max(0, sub(value, 20))));
    return delta;
  }

  function rustRoundUnsigned(value) {
    return Math.max(0, Math.floor(f32(value) + 0.5));
  }

  function fuzzBounds(interval) {
    const value = f32(interval);
    const delta = fuzzDelta(value);
    return [rustRoundUnsigned(sub(value, delta)), rustRoundUnsigned(add(value, delta))];
  }

  function constrainedFuzzBounds(interval, minimum = 1, maximum = MAX_INTERVAL) {
    const max = Math.max(1, Math.floor(maximum));
    const min = Math.max(0, Math.min(max, Math.floor(minimum)));
    const boundedInterval = clamp(Number(interval) || 1, min, max);
    let [lower, upper] = fuzzBounds(boundedInterval);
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
    const factor = clamp(Number(fuzzFactor) || 0, 0, 0.99999994);
    const width = f32(1 + upper - lower);
    return Math.floor(add(lower, mul(factor, width)));
  }

  return Object.freeze({
    VERSION, DEFAULT_WEIGHTS, STABILITY_MIN, STABILITY_MAX, DIFFICULTY_MIN,
    DIFFICULTY_MAX, MAX_INTERVAL, DECAY, FACTOR, f32, clamp,
    forgettingCurveFactor, retrievability, nextInterval, initialStability, stabilityAfterSuccess, stabilityAfterFailure, stabilityShortTerm,
    initialDifficulty, rawInitialDifficulty, step, nextStates, fuzzDelta, fuzzBounds,
    constrainedFuzzBounds, minimumReviewFuzzInterval, applyFuzz
  });
});
