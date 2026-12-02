const assert = require('node:assert/strict');
const fs = require('../fsrs6.js');

assert.equal(fs.VERSION, 'FSRS-6.6.2-JS-f32');
assert.equal(fs.DEFAULT_WEIGHTS.length, 21);
assert.ok(Math.abs(fs.retrievability(10, 0) - 1) < 1e-12);
assert.ok(Math.abs(fs.retrievability(10, 10) - 0.9) < 1e-6);
assert.ok(Math.abs(fs.nextInterval(10, 0.9) - 10) < 1e-6);
assert.ok(Math.abs(fs.initialStability(1) - 0.212) < 1e-6);
assert.ok(Math.abs(fs.initialStability(2) - 1.2931) < 1e-6);
assert.ok(Math.abs(fs.initialStability(3) - 2.3065) < 1e-6);
assert.ok(Math.abs(fs.initialStability(4) - 8.2956) < 1e-6);

// Reference cases from Anki's fuzz.rs tests.
assert.deepEqual(fs.fuzzBounds(2.5), [2, 4]);
for (const [factor, expected] of [[0, 2], [0.5, 3], [0.99, 4]]) {
  assert.equal(fs.applyFuzz(2.5, 0, 100, factor), expected);
}
assert.deepEqual(fs.fuzzBounds(7), [5, 9]);
assert.deepEqual(fs.fuzzBounds(17), [14, 20]);
assert.deepEqual(fs.fuzzBounds(37), [33, 41]);
assert.deepEqual(fs.fuzzBounds(2.49), [2, 2]);
assert.equal(fs.minimumReviewFuzzInterval(2.7269483, 4), 4);
assert.equal(fs.minimumReviewFuzzInterval(2.7269483, 5), 0);
assert.equal(fs.minimumReviewFuzzInterval(4.591988, 4), 5);

const before = { stability: 10, difficulty: 5 };
const again = fs.step(before, 1, 10);
const w = fs.DEFAULT_WEIGHTS;
const r = fs.retrievability(10, 10);
const rawFailure = w[11] * Math.pow(5, -w[12]) * (Math.pow(11, w[13]) - 1) * Math.exp((1-r)*w[14]);
const boundedFailure = 10 / Math.exp(w[17]*w[18]);
assert.ok(Math.abs(again.stability - Math.min(rawFailure, boundedFailure)) < 1e-6);
assert.ok(again.stability <= boundedFailure + 1e-6, 'failure stability must obey the reference minimum bound');
assert.throws(() => fs.step(before, 5, 1), RangeError);

// Differential reference vectors published in fsrs-rs v6.6.2 model.rs.
const recallVectors = [
  [0, 1, 1.0], [1, 2, 0.9403443], [2, 3, 0.9253786],
  [3, 4, 0.9185229], [4, 4, 0.9], [5, 2, 0.8261359]
];
for (const [elapsed, stability, expected] of recallVectors) {
  assert.ok(Math.abs(fs.retrievability(stability, elapsed) - expected) < 2e-7,
    `Rust FSRS-6 reference retrievability mismatch at t=${elapsed}, s=${stability}`);
}
const difficultyVectors = [8.341763, 6.6659956, 4.990228, 3.3144615];
for (let grade = 1; grade <= 4; grade += 1) {
  const actual = fs.step({ stability: 5, difficulty: 5 }, grade, 1).difficulty;
  assert.ok(Math.abs(actual - difficultyVectors[grade - 1]) < 2e-6,
    `Rust FSRS-6 mean-reversion difficulty mismatch for grade ${grade}`);
}
assert.ok(fs.rawInitialDifficulty(4) < 0, 'mean reversion must use the unclamped initial Easy difficulty');

// Further published scalar model.rs vectors: long-term success/failure and same-day updates.
const desiredRecall = [0.9, 0.8, 0.7, 0.6];
const expectedSuccess = [25.602541, 28.226582, 58.656002, 127.226685];
const expectedFailure = [1.0525396, 1.1894329, 1.3680838, 1.584989];
const expectedShortTerm = [1.596818, 5.0, 5.0, 8.12961];
for (let i = 0; i < 4; i += 1) {
  const rating = i + 1;
  const recall = desiredRecall[i];
  const success = fs.stabilityAfterSuccess(5, rating, recall, rating);
  assert.ok(Math.abs(success - expectedSuccess[i]) < 3e-4,
    `Rust FSRS-6 success-stability vector mismatch for grade ${rating}`);
  const failure = fs.stabilityAfterFailure(5, rating, recall);
  assert.ok(Math.abs(failure - expectedFailure[i]) < 3e-5,
    `Rust FSRS-6 failure-stability vector mismatch for difficulty ${rating}`);
  const short = fs.stabilityShortTerm(5, rating);
  assert.ok(Math.abs(short - expectedShortTerm[i]) < 2e-5,
    `Rust FSRS-6 short-term vector mismatch for grade ${rating}`);
}
console.log('FSRS-6.6.2 Rust reference vector checks passed.');
