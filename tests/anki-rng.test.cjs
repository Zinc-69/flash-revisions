const assert = require('node:assert/strict');
const { test } = require('node:test');
const rng = require('../anki-rng.js');

test('ChaCha12 output matches the rand 0.10.3 StdRng compatibility vector', () => {
  const seed = new Uint8Array([1,0,0,0,23,0,0,0,200,1,0,0,210,30,0,0,...Array(16).fill(0)]);
  const block = rng.chacha12Block(seed);
  const u64 = BigInt(block[0]) + (BigInt(block[1]) << 32n);
  assert.equal(u64, 10719222850664546238n);
});

test('Anki seed adds numeric card id and reps, with reschedule reps offset', () => {
  assert.equal(rng.seedForCard(42n, 3), 45n);
  assert.equal(rng.seedForCard(42n, 3, true), 44n);
});

test('FLASH card surrogate remains a numeric string and fuzz is deterministic per rep', () => {
  const id = rng.stableCardId('card-uuid-1');
  assert.match(id, /^\d+$/);
  const card = { id:'card-uuid-1', fsrsCardId:id, totalReviews:5 };
  const a = rng.cardFuzzFactor(card), b = rng.cardFuzzFactor(card);
  assert.equal(a,b);
  assert.ok(a >= 0 && a < 1);
  assert.notEqual(a, rng.cardFuzzFactor({...card,totalReviews:6}));
});
