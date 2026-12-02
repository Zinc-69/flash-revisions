/* FLASH V9 — Anki-compatible queue statuses and sibling burying.
 * This is a standalone implementation inspired by Anki's documented queue model.
 * It is not the Anki rslib scheduler and does not claim bit-for-bit parity.
 */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const STATUS = Object.freeze({ ACTIVE: 'active', SUSPENDED: 'suspended', SCHED_BURIED: 'schedBuried', USER_BURIED: 'userBuried' });

  function queueStatus(card, now = Date.now()) {
    if (!card) return STATUS.SUSPENDED;
    if (card.suspended === true || card.queueState === STATUS.SUSPENDED) return STATUS.SUSPENDED;
    if ((card.queueState === STATUS.SCHED_BURIED || card.queueState === STATUS.USER_BURIED) && Number(card.buriedUntil) > now) {
      return card.queueState;
    }
    return STATUS.ACTIVE;
  }
  function isSuspended(card) { return Boolean(card && (card.suspended === true || card.queueState === STATUS.SUSPENDED)); }
  function isBuried(card, now = Date.now()) {
    const status = queueStatus(card, now);
    return status === STATUS.SCHED_BURIED || status === STATUS.USER_BURIED;
  }
  function isAvailable(card, now = Date.now(), deckSuspended = false) {
    return Boolean(card && !deckSuspended && queueStatus(card, now) === STATUS.ACTIVE);
  }
  function bury(card, mode, expiresAt, byCardId = null) {
    if (!card || isSuspended(card)) return { ...card };
    const queueState = mode === 'manual' ? STATUS.USER_BURIED : STATUS.SCHED_BURIED;
    return { ...card, suspended: false, queueState, buriedUntil: Number(expiresAt), buriedByCardId: byCardId || null };
  }
  function unbury(card) {
    if (!card) return card;
    const next = { ...card };
    if (next.queueState === STATUS.SCHED_BURIED || next.queueState === STATUS.USER_BURIED) {
      delete next.queueState; delete next.buriedUntil; delete next.buriedByCardId;
    }
    return next;
  }
  function suspend(card) {
    if (!card) return card;
    const next = unbury(card);
    next.suspended = true;
    next.queueState = STATUS.SUSPENDED;
    return next;
  }
  function unsuspend(card) {
    if (!card) return card;
    const next = { ...card, suspended: false };
    if (next.queueState === STATUS.SUSPENDED) delete next.queueState;
    return next;
  }
  function cardKind(card, now, nextDayStart) {
    const state = card?.schedulerState || (Number(card?.fsrsStability) > 0 ? 'review' : 'new');
    if (state === 'new') return 'new';
    if (state === 'review') return 'review';
    if (state === 'learning' || state === 'relearning') {
      return Number(card?.dueAt) >= nextDayStart ? 'interdayLearning' : 'intradayLearning';
    }
    return 'new';
  }
  const ORDER = Object.freeze({ intradayLearning: 0, interdayLearning: 1, review: 2, new: 3 });
  function autoBurySiblings(current, cards, options, now, nextDayStart) {
    const group = String(current?.siblingGroupId || '').trim();
    if (!group || !current) return [];
    const currentKind = cardKind(current, now, nextDayStart);
    const currentRank = ORDER[currentKind] ?? 3;
    const enabled = {
      new: options?.buryNewSiblings !== false,
      review: options?.buryReviewSiblings !== false,
      interdayLearning: options?.buryInterdayLearningSiblings !== false
    };
    const updates = [];
    for (const candidate of cards || []) {
      if (!candidate || candidate.id === current.id || String(candidate.siblingGroupId || '').trim() !== group) continue;
      if (queueStatus(candidate, now) !== STATUS.ACTIVE) continue;
      const kind = cardKind(candidate, now, nextDayStart);
      if (kind === 'intradayLearning') continue; // Anki does not bury learning cards.
      if (ORDER[kind] < currentRank || !enabled[kind]) continue;
      updates.push(bury(candidate, 'scheduled', nextDayStart, current.id));
    }
    return updates;
  }
  function clearExpired(cards, now = Date.now()) {
    return (cards || []).map(card => isBuried(card, now) ? card : unbury(card));
  }
  root.FLASH_ANKI_QUEUE = Object.freeze({
    VERSION: '1.0.0', DAY, STATUS, queueStatus, isSuspended, isBuried, isAvailable,
    bury, unbury, suspend, unsuspend, cardKind, autoBurySiblings, clearExpired
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FLASH_ANKI_QUEUE;
})(typeof window !== 'undefined' ? window : globalThis);
