/*
 * FLASH — deterministic Anki StdRng compatibility shim.
 * Reference: rand 0.10.3 StdRng = ChaCha12Rng, rand_core 0.10.1 seed_from_u64.
 * Anki seed = CardId.rotate_left(8).wrapping_add(reps) (u64); f32 UniformFloat uses
 * the upper 23 random bits mapped to [0, 1).
 */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_ANKI_RNG = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const MASK64 = (1n << 64n) - 1n;
  const MUL = 0x5851f42d4c957f2dn;
  const INC = 0xa17654e46fbe17f3n;
  const C = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574];
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
  const qr = (x, a, b, c, d) => {
    x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl(x[d] ^ x[a], 16);
    x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl(x[b] ^ x[c], 12);
    x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl(x[d] ^ x[a], 8);
    x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl(x[b] ^ x[c], 7);
  };
  function chacha12Block(seedBytes, counter = 0n) {
    if (!(seedBytes instanceof Uint8Array) || seedBytes.length !== 32) throw new TypeError('ChaCha12 seed must be 32 bytes.');
    const key = new Uint32Array(8);
    const view = new DataView(seedBytes.buffer, seedBytes.byteOffset, seedBytes.byteLength);
    for (let i = 0; i < 8; i++) key[i] = view.getUint32(i * 4, true);
    const state = new Uint32Array(16);
    state.set(C, 0); state.set(key, 4);
    state[12] = Number(counter & 0xffffffffn);
    state[13] = Number((counter >> 32n) & 0xffffffffn);
    // Stream identifier / nonce is zero, matching ChaCha12Rng's initial state.
    const x = new Uint32Array(state);
    for (let round = 0; round < 6; round++) {
      qr(x, 0, 4, 8, 12); qr(x, 1, 5, 9, 13); qr(x, 2, 6, 10, 14); qr(x, 3, 7, 11, 15);
      qr(x, 0, 5, 10, 15); qr(x, 1, 6, 11, 12); qr(x, 2, 7, 8, 13); qr(x, 3, 4, 9, 14);
    }
    const out = new Uint32Array(16);
    for (let i = 0; i < 16; i++) out[i] = (x[i] + state[i]) >>> 0;
    return out;
  }
  function pcg32(state) {
    state.value = (state.value * MUL + INC) & MASK64;
    const x = state.value;
    const xorshifted = Number((((x >> 18n) ^ x) >> 27n) & 0xffffffffn) >>> 0;
    const rot = Number((x >> 59n) & 31n);
    const value = ((xorshifted >>> rot) | (xorshifted << ((-rot) & 31))) >>> 0;
    return value;
  }
  function seedFromU64(seed) {
    const state = { value: BigInt.asUintN(64, BigInt(seed)) };
    const bytes = new Uint8Array(32);
    const view = new DataView(bytes.buffer);
    for (let i = 0; i < 8; i++) view.setUint32(i * 4, pcg32(state), true);
    return bytes;
  }
  function uniformF32FromSeed(seed) {
    const block = chacha12Block(seedFromU64(seed));
    // rand 0.10 UniformFloat<f32>: (next_u32 >> 9) interpreted as a 1.x f32,
    // then minus 1.0; this is exactly mantissa / 2^23.
    return Math.fround((block[0] >>> 9) / 8388608);
  }
  function rotateLeft64(value, bits = 8n) {
    const n = BigInt.asUintN(64, BigInt(value));
    const k = BigInt(bits) & 63n;
    if (k === 0n) return n;
    return BigInt.asUintN(64, (n << k) | (n >> (64n - k)));
  }
  function seedForCard(cardId, reps, forReschedule = false) {
    const n = BigInt(Math.max(0, Math.trunc(Number(reps) || 0)));
    // Anki's Card::review_seed() is id.rotate_left(8).wrapping_add(reps).
    // The reschedule path uses the seed for the preceding repetition.
    const effectiveReps = forReschedule && n > 0n ? n - 1n : n;
    return BigInt.asUintN(64, rotateLeft64(cardId, 8n) + effectiveReps);
  }
  function stableCardId(id) {
    // FLASH IDs are strings, unlike Anki's integer CardId. Store a stable 64-bit
    // surrogate so a card keeps the same random stream across reloads/devices.
    const text = String(id ?? '');
    let h = 0xcbf29ce484222325n;
    for (let i = 0; i < text.length; i++) {
      const cp = text.codePointAt(i);
      h ^= BigInt(cp);
      h = BigInt.asUintN(64, h * 0x100000001b3n);
      if (cp > 0xffff) i++;
    }
    return (h & 0x7fffffffffffffffn).toString();
  }
  function cardFuzzFactor(card, forReschedule = false) {
    let id;
    try { id = card?.fsrsCardId != null ? BigInt(String(card.fsrsCardId)) : BigInt(stableCardId(card?.id)); }
    catch { id = BigInt(stableCardId(card?.id)); }
    const reps = Math.max(0, Math.trunc(Number(card?.totalReviews) || 0));
    return uniformF32FromSeed(seedForCard(id, reps, forReschedule));
  }
  return Object.freeze({ chacha12Block, seedFromU64, uniformF32FromSeed, rotateLeft64, seedForCard, stableCardId, cardFuzzFactor });
});
