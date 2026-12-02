const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const queue = require('../anki-queue.js');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const now = new Date(2026, 11, 2, 12).getTime();
const nextDay = new Date(2026, 11, 3, 4).getTime();

test('suspension is distinct from burial and does not rewrite memory or due date', () => {
  const card = { id:'c1', dueAt:now+12345, fsrsStability:8.2, fsrsDifficulty:5.1, queueState:queue.STATUS.USER_BURIED, buriedUntil:nextDay };
  const suspended = queue.suspend(card);
  assert.equal(queue.queueStatus(suspended, now), queue.STATUS.SUSPENDED);
  assert.equal(suspended.dueAt, card.dueAt);
  assert.equal(suspended.fsrsStability, card.fsrsStability);
  assert.equal(suspended.fsrsDifficulty, card.fsrsDifficulty);
  assert.equal(suspended.buriedUntil, undefined, 'suspending unburies the card');
  const restored = queue.unsuspend(suspended);
  assert.equal(queue.queueStatus(restored, now), queue.STATUS.ACTIVE);
  assert.equal(restored.dueAt, card.dueAt);
});

test('manual and scheduler burial are separate reversible queue states', () => {
  const card = { id:'c1', dueAt:now };
  const manual = queue.bury(card, 'manual', nextDay);
  assert.equal(queue.queueStatus(manual, now), queue.STATUS.USER_BURIED);
  const scheduled = queue.bury(card, 'scheduled', nextDay, 'sibling');
  assert.equal(queue.queueStatus(scheduled, now), queue.STATUS.SCHED_BURIED);
  assert.equal(queue.queueStatus(queue.unbury(manual), now), queue.STATUS.ACTIVE);
  assert.equal(queue.queueStatus(queue.unbury(scheduled), now), queue.STATUS.ACTIVE);
});

test('burial expires at next-day boundary without moving the card due date', () => {
  const card = queue.bury({ id:'c1', dueAt:now+999999 }, 'manual', nextDay);
  assert.equal(queue.isAvailable(card, nextDay-1), false);
  assert.equal(queue.isAvailable(card, nextDay), true);
  assert.equal(queue.clearExpired([card], nextDay)[0].queueState, undefined);
});

test('sibling burying only applies within the same explicit note/group', () => {
  const current = { id:'c1', siblingGroupId:'note-1', schedulerState:'review', dueAt:now };
  const siblings = [
    { id:'c2', siblingGroupId:'note-1', schedulerState:'review', dueAt:now },
    { id:'c3', siblingGroupId:'note-1', schedulerState:'new', dueAt:now },
    { id:'c4', siblingGroupId:'note-2', schedulerState:'review', dueAt:now },
    { id:'c5', siblingGroupId:'note-1', schedulerState:'learning', dueAt:now+60000 }
  ];
  const updates = queue.autoBurySiblings(current, [current, ...siblings], {
    buryNewSiblings:true, buryReviewSiblings:true, buryInterdayLearningSiblings:true
  }, now, nextDay);
  assert.deepEqual(updates.map(c=>c.id).sort(), ['c2','c3']);
  assert.ok(updates.every(c=>queue.queueStatus(c, now)===queue.STATUS.SCHED_BURIED));
});

test('sibling burying respects review options and Anki queue ordering', () => {
  const current = { id:'review', siblingGroupId:'g', schedulerState:'review', dueAt:now };
  const newSibling = { id:'new', siblingGroupId:'g', schedulerState:'new', dueAt:now };
  const reviewSibling = { id:'review2', siblingGroupId:'g', schedulerState:'review', dueAt:now };
  const updates = queue.autoBurySiblings(current, [current,newSibling,reviewSibling], {
    buryNewSiblings:true, buryReviewSiblings:false, buryInterdayLearningSiblings:true
  }, now, nextDay);
  assert.deepEqual(updates.map(c=>c.id), ['new']);
  const newCurrent = { id:'new1', siblingGroupId:'g', schedulerState:'new', dueAt:now };
  const earlierReview = { id:'rev1', siblingGroupId:'g', schedulerState:'review', dueAt:now };
  assert.deepEqual(queue.autoBurySiblings(newCurrent,[newCurrent,earlierReview],{
    buryNewSiblings:true, buryReviewSiblings:true, buryInterdayLearningSiblings:true
  },now,nextDay), []);
});

test('app excludes suspended and buried cards from all revision scopes', () => {
  assert.match(app, /function isCardEnabled\(card, now = Date\.now\(\)\)/);
  assert.match(app, /ANKI_QUEUE\.isAvailable\(card, now, deck\?\.suspended === true\)/);
  assert.match(app, /cardsOverride\.filter\(isCardEnabled\)/);
  assert.match(app, /isCardEnabled\(card, now\)/);
});

test('editing a card returns to its original chapter on cancel and save', () => {
  assert.match(app, /editReturnDeckId = sourceCard\?\.deckId/);
  assert.match(app, /const returnDeckId = editReturnDeckId \|\| previous\.deckId \|\| deck\.id/);
  assert.match(app, /data-action="cancel-edit"/);
});


test('a leech suspended by the scheduler is not reinserted into the active session', () => {
  assert.match(app, /event\.stateAfter === 'relearning'\) && isCardEnabled\(updatedCard, now\)/);
  assert.match(app, /card\.queueState = ANKI_QUEUE\.STATUS\.SUSPENDED/);
});

test('the DS selector reserves vertical space between a subject checkbox and its helper text', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(css, /\.scope-matter\s*\{[^}]*gap:\s*13px/s);
  assert.match(css, /\.scope-matter span small\s*\{[^}]*padding-top:\s*2px/s);
  assert.match(css, /\.scope-picker\s*\{[^}]*gap:\s*13px/s);
});

test('settings inputs are stacked and constrained to the iPhone viewport', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(css, /@media\s*\(max-width:\s*620px\)[\s\S]*?\.form-grid\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)/);
  assert.match(css, /\.form-card input,.form-card textarea,.form-card select,.field input,.field textarea,.field select\s*\{[^}]*width:\s*100%[^}]*max-width:\s*100%/s);
});


test('expired buried queue metadata is cleaned during data refresh without changing scheduling', () => {
  assert.match(app, /const expiredBurials = cards\.filter\(card =>[\s\S]*?Number\(card\.buriedUntil\) <= nowForBurialExpiry/);
  assert.match(app, /cards = cards\.map\(card => expiredIds\.has\(card\.id\) \? ANKI_QUEUE\.unbury\(card\) : card\)/);
});
