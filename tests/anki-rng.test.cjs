const assert = require('node:assert/strict');
const { test } = require('node:test');
const rng = require('../anki-rng.js');

test('ChaCha12 output matches the rand 0.10.3 StdRng compatibility vector', () => {
  const seed = new Uint8Array([1,0,0,0,23,0,0,0,200,1,0,0,210,30,0,0,...Array(16).fill(0)]);
  const block = rng.chacha12Block(seed);
  const u64 = BigInt(block[0]) + (BigInt(block[1]) << 32n);
  assert.equal(u64, 10719222850664546238n);
});

test('Anki review seed is CardId.rotate_left(8) plus reps with u64 wrapping', () => {
  assert.equal(rng.rotateLeft64(42n, 8n), 10752n);
  assert.equal(rng.seedForCard(42n, 3), 10755n);
  assert.equal(rng.seedForCard(42n, 3, true), 10754n);
  assert.equal(rng.seedForCard((1n << 64n) - 1n, 2), 1n);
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
