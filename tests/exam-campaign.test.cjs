const assert = require('node:assert/strict');
const { test } = require('node:test');
const FSRS = require('../fsrs6.js');
const campaign = require('../exam-campaign.js');
const DAY = 86_400_000;

function dateKey(ts) { return new Date(ts).toISOString().slice(0, 10); }
function dayStart(ts) { const d = new Date(ts); d.setUTCHours(0,0,0,0); return d.getTime(); }
function options(now, retention = 0.95) {
  return { fsrs: FSRS, now, dayStart, dateKey, stateOf: card => card.schedulerState || 'new', retention, maxForecastReviews: 16 };
}

test('new cards receive a first exposure and follow-up reviews before the DS', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const plan = { id: 'ds', date: '2026-12-10', title: 'Maths' };
  const card = { id: 'new-1', schedulerState: 'new', dueAt: now, fsrsStability: 0, fsrsDifficulty: 0 };
  const before = structuredClone(card);
  const result = campaign.build(plan, [card], options(now));
  assert.ok(result.tasks.length >= 2, 'at least the first exposure and one spaced repetition are planned');
  assert.equal(result.tasks[0].date, '2026-12-01');
  assert.ok(result.tasks.every(task => task.date < plan.date), 'no task is planned on the DS day');
  assert.equal(result.atRiskCards, 1);
  assert.deepEqual(card, before, 'a forecast must not mutate the real card');
});

test('review cards are planned from current memory and repeated Good assumptions', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const plan = { id: 'ds', date: '2026-12-20' };
  const card = { id: 'review-1', schedulerState: 'review', fsrsStability: 4, fsrsDifficulty: 5, lastReviewedAt: now - 7*DAY, dueAt: now + 30*DAY, interval: 30 };
  const result = campaign.build(plan, [card], options(now));
  assert.ok(result.tasks.length >= 2, 'a fragile card should be scheduled more than once over a long enough horizon');
  assert.ok(result.cards[0].atRisk);
  assert.ok(result.byDay.length > 1);
  assert.equal(result.tasks.every(task => task.date < plan.date), true);
});

test('safe review card is not forced into the campaign', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const plan = { id: 'ds', date: '2026-12-03' };
  const card = { id: 'safe', schedulerState: 'review', fsrsStability: 100, fsrsDifficulty: 3, lastReviewedAt: now, dueAt: now + 90*DAY, interval: 90 };
  const result = campaign.build(plan, [card], options(now, 0.90));
  assert.equal(result.tasks.length, 0);
  assert.equal(result.atRiskCards, 0);
});

test('learning cards use the next step date and forecast graduation without saving it', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const plan = { id: 'ds', date: '2026-12-08' };
  const card = { id: 'learning', schedulerState: 'learning', learningRemaining: 1, fsrsStability: 2, fsrsDifficulty: 6, lastReviewedAt: now - 1_000, dueAt: now + 60_000, interval: 0 };
  const result = campaign.build(plan, [card], options(now));
  assert.equal(result.tasks[0].kind, 'learning');
  assert.equal(result.tasks[0].date, '2026-12-01');
  assert.ok(result.tasks.length > 1);
  assert.equal(card.schedulerState, 'learning');
});

test('campaign date boundary and expired plans are safe', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const sameDay = campaign.build({ id: 'same', date: '2026-12-01' }, [{ id: 'n', schedulerState: 'new' }], options(now));
  assert.equal(sameDay.tasks.length, 0, 'there is no study day before a same-day exam');
  const expired = campaign.build({ id: 'old', date: '2026-11-30' }, [], options(now));
  assert.equal(expired.expired, true);
  assert.equal(expired.tasks.length, 0);
});


test('pre-rollover sessions are labelled with the current civil date, not yesterday', () => {
  const now = Date.UTC(2026, 11, 1, 2, 30);
  function ankiDayStart(ts) {
    const d = new Date(ts); d.setUTCHours(4, 0, 0, 0);
    if (ts < d.getTime()) d.setUTCDate(d.getUTCDate() - 1);
    return d.getTime();
  }
  const plan = { id: 'early-ds', date: '2026-12-05' };
  const card = { id: 'early-new', schedulerState: 'new', dueAt: now };
  const opts = { ...options(now), dayStart: ankiDayStart };
  const result = campaign.build(plan, [card], opts);
  assert.equal(result.today, '2026-12-01');
  assert.ok(result.tasksToday >= 2, 'new exposure and short learning step belong to today');
  assert.ok(result.tasks.every(task => task.date === '2026-12-01' || task.date > '2026-12-01'));
  assert.equal(result.tasks.some(task => task.date === '2026-11-30'), false);
});

test('new-card campaign counts the short learning follow-up separately', () => {
  const now = Date.UTC(2026, 11, 1, 12);
  const result = campaign.build({ id: 'new-steps', date: '2026-12-06' }, [
    { id: 'new-steps-card', schedulerState: 'new', dueAt: now }
  ], options(now));
  assert.deepEqual(result.tasks.slice(0, 2).map(task => task.kind), ['new', 'learning']);
  assert.equal(result.tasksToday, 2);
});
