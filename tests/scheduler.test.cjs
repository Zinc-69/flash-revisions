const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const fsrs = require('../fsrs6.js');
const examCampaign = require('../exam-campaign.js');
const mathDelimiters = require('../math-delimiters.js');
const ankiRng = require('../anki-rng.js');
const fsrsOptimizer = require('../fsrs-optimizer.js');
const ankiQueue = require('../anki-queue.js');

function el() {
  return { innerHTML: '', textContent: '', hidden: false, value: '', dataset: {},
    addEventListener() {}, classList: { toggle() {}, add() {} }, closest() { return null; },
    querySelectorAll() { return []; }, querySelector(selector) { return selector === '.math-inline, .math-block' && /math-(inline|block)/.test(this.innerHTML) ? {} : null; }, prepend() {}, click() {}, setAttribute() {} };
}
const nodes = new Map();
const main = el();
const document = {
  hidden: false,
  getElementById(id) { if (!nodes.has(id)) nodes.set(id, el()); return id === 'main-content' ? main : nodes.get(id); },
  querySelectorAll() { return []; }, querySelector() { return null; },
  addEventListener() {}, createElement() { return el(); }
};
const window = { FLASH_FSRS6: fsrs, FLASH_EXAM_CAMPAIGN: examCampaign, FLASH_MATH_DELIMITERS: mathDelimiters, FLASH_ANKI_RNG: ankiRng, FLASH_FSRS_OPTIMIZER: fsrsOptimizer, FLASH_ANKI_QUEUE: ankiQueue, __flashDSReasons: new Map(), addEventListener() {}, scrollTo() {} };
const crypto = { getRandomValues(array) { array[0] = 0x80000000; return array; }, randomUUID() { return 'test-id'; } };
const context = {
  window, document, navigator: { onLine: true }, location: { protocol: 'http:' },
  crypto, console, Date, Math, Map, Set, Uint32Array, Array, Object, String, Number,
  JSON, Intl, RegExp, Error, RangeError, Promise, Blob, URL, setTimeout, clearTimeout,
  atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64')
};
let source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
source = source.replace(/\ninit\(\);\s*$/, '\n');
source += `\nglobalThis.__test = { learningStepTransition, ankiLeechThresholdMet, FSRS: window.FLASH_FSRS6, EXAM_CAMPAIGN: window.FLASH_EXAM_CAMPAIGN, buildExamCampaign, setMainHTML, graduationInterval, reviewIntervalsForStates, fsrsSchedulerAnswer, cardFuzzFactor, schedulerSettings, schedulerStateOf, schedulerElapsedDays, getDueCards, setTestData(cards, plans, decks=[]) { allCards=cards; examPlans=plans||[]; allDecks=decks; }, setSettings(value) { schedulerSettings=normalizeSchedulerSettings(value); }, getReviewOrder() { return reviewOrder; }, setReviewOrder(v) { reviewOrder=v; }, setReviewSession(v) { reviewSession=v; }, getReviewSession() { return reviewSession; }, setReviewStartedAt(v) { reviewStartedAt=v; }, renderRichText, PROMPT_IA, parseFlashText, scopeCards, scopeLabel, cardAvailableInSession, reviewSpecificDeck, startSpacedSession, renderReview, setReveal(v) { reviewRevealed=v; }, setEarlyIds(v) { reviewEarlyIds = new Set(v); }, getEarlyIds() { return [...reviewEarlyIds]; }, cardFuzzFactor, parseStepInput, normalizeSchedulerSettings, optimizerReviewLogs };`;
vm.runInNewContext(source, context, { filename: 'app.js' });
const t = context.__test;
const DAY = 86400000;
const now = new Date(2026, 10, 29, 12, 0, 0).getTime();

// Defaults and the configured day rollover.
assert.deepEqual(Array.from(t.schedulerSettings.learningSteps), [60, 600]);
assert.deepEqual(Array.from(t.schedulerSettings.relearningSteps), [600]);

let card = { id: 'new-again', schedulerState: 'new', dueAt: now, lapses: 0 };
let event = t.fsrsSchedulerAnswer(card, 'again', now);
assert.equal(card.schedulerState, 'learning');
assert.equal(card.learningRemaining, 2);
assert.equal(card.dueAt, now + 60000);
assert.equal(event.stateAfter, 'learning');

card = { id: 'new-good', schedulerState: 'new', dueAt: now };
event = t.fsrsSchedulerAnswer(card, 'good', now);
assert.equal(card.schedulerState, 'learning');
assert.equal(card.learningRemaining, 1);
assert.equal(card.dueAt, now + 600000);

event = t.fsrsSchedulerAnswer(card, 'good', now + 600000);
assert.equal(card.schedulerState, 'review');
assert.ok(card.interval >= 1);
assert.ok(card.dueAt > now + 600000);

card = { id: 'new-hard', schedulerState: 'new', dueAt: now };
t.fsrsSchedulerAnswer(card, 'hard', now);
assert.equal(card.schedulerState, 'learning');
assert.equal(card.learningRemaining, 2);
assert.equal(card.dueAt, now + 330000);

card = { id: 'review-again', schedulerState: 'review', fsrsStability: 10, fsrsDifficulty: 5, lastReviewedAt: now - 10*DAY, dueAt: now, interval: 10, lapses: 2 };
event = t.fsrsSchedulerAnswer(card, 'again', now);
assert.equal(card.schedulerState, 'relearning');
assert.equal(card.learningRemaining, 1);
assert.equal(card.lapses, 3);
assert.equal(card.dueAt, now + 600000);
assert.equal(event.stateAfter, 'relearning');

card = { id: 'relearning-hard', schedulerState: 'relearning', learningRemaining: 1, fsrsStability: 2, fsrsDifficulty: 6, lastReviewedAt: now - 600000, dueAt: now, interval: 1, lapses: 1 };
t.fsrsSchedulerAnswer(card, 'hard', now);
assert.equal(card.schedulerState, 'relearning');
assert.equal(card.dueAt, now + 900000);

card = { id: 'relearning-one-step-hard', schedulerState: 'learning', learningRemaining: 1, fsrsStability: 1, fsrsDifficulty: 5, dueAt: now, lapses: 0 };
const oneStepHard = t.learningStepTransition([600], 1, 'hard');
assert.equal(oneStepHard.delay, 900, 'Anki uses 1.5x the only learning step for Hard');
assert.equal(t.learningStepTransition([60,600,3600], 1, 'hard').delay, 3600, 'Hard repeats a later learning step');
assert.equal(t.ankiLeechThresholdMet(7, 8), false);
assert.equal(t.ankiLeechThresholdMet(8, 8), true);
assert.equal(t.ankiLeechThresholdMet(10, 8), false);
assert.equal(t.ankiLeechThresholdMet(12, 8), true, 'Anki re-triggers the leech threshold every rounded-up half threshold');
assert.equal(t.ankiLeechThresholdMet(1, 0), false, 'zero disables leech detection');
t.setSettings({ desiredRetention: 0.9, leechThreshold: 8, leechAction: 'tag' });
const tagOnlyLeech = { id: 'leech-tag', schedulerState: 'review', fsrsStability: 10, fsrsDifficulty: 5, lastReviewedAt: now - 10*DAY, dueAt: now, interval: 10, lapses: 7, tags: ['cours'] };
t.fsrsSchedulerAnswer(tagOnlyLeech, 'again', now);
assert.equal(tagOnlyLeech.leeched, true);
assert.ok(tagOnlyLeech.tags.includes('leech'));
assert.equal(tagOnlyLeech.suspended, undefined, 'tag-only leech action does not suspend');
t.setSettings({ desiredRetention: 0.9, leechThreshold: 8, leechAction: 'suspend' });
const suspendedLeech = { id: 'leech-suspend', schedulerState: 'review', fsrsStability: 10, fsrsDifficulty: 5, lastReviewedAt: now - 10*DAY, dueAt: now, interval: 10, lapses: 11 };
t.fsrsSchedulerAnswer(suspendedLeech, 'again', now);
assert.equal(suspendedLeech.lapses, 12);
assert.equal(suspendedLeech.suspended, true);
assert.equal(suspendedLeech.queueState, 'suspended');
assert.equal(suspendedLeech.schedulerState, 'relearning', 'leech suspension preserves scheduler memory/state for later reactivation');


card = { id: 'relearning-good', schedulerState: 'relearning', learningRemaining: 1, fsrsStability: 2, fsrsDifficulty: 6, lastReviewedAt: now - 600000, dueAt: now, interval: 1, lapses: 1 };
t.fsrsSchedulerAnswer(card, 'good', now);
assert.equal(card.schedulerState, 'review');
assert.ok(card.dueAt > now);

// Review intervals preserve strictly increasing grade ordering.
card = { id: 'review-grades', schedulerState: 'review', fsrsStability: 20, fsrsDifficulty: 5, lastReviewedAt: now - 7*DAY, dueAt: now, interval: 7, lapses: 0 };
const states = ['hard','good','easy'].map(r => {
  const c = { ...card };
  t.fsrsSchedulerAnswer(c, r, now);
  return c.interval;
});
assert.ok(states[0] >= 1 && states[1] > states[0] && states[2] > states[1], `review intervals must increase by rating: ${states}`);
const hardEase = { ...card, easeFactor: 2.5 }; t.fsrsSchedulerAnswer(hardEase, 'hard', now); assert.equal(hardEase.easeFactor, 2.35);
const easyEase = { ...card, easeFactor: 2.5 }; t.fsrsSchedulerAnswer(easyEase, 'easy', now); assert.equal(easyEase.easeFactor, 2.65);
const againEase = { ...card, easeFactor: 1.35 }; t.fsrsSchedulerAnswer(againEase, 'again', now); assert.equal(againEase.easeFactor, 1.3);
const newStates = t.FSRS.nextStates(null, 0, t.schedulerSettings.desiredRetention);
const goodGrad = t.FSRS.applyFuzz(Math.max(1, newStates.good.interval), 1, t.schedulerSettings.maximumInterval, 0.5);
const expectedEasyGrad = t.FSRS.applyFuzz(Math.max(1, Math.round(newStates.easy.interval)), goodGrad + 1, t.schedulerSettings.maximumInterval, 0.5);
assert.equal(t.graduationInterval(newStates, 'easy', 0.5), expectedEasyGrad, 'Anki rounds the FSRS Easy graduation interval before fuzzing it');

// DS overlay never mutates card FSRS fields or dueAt, and does not apply an arbitrary daily quota.
t.setSettings({ desiredRetention: 0.9, dsRetention: 0.95 });
const dueReview = { id: 'ds-review', deckId: 'd1', schedulerState: 'review', fsrsStability: 2, fsrsDifficulty: 7, lastReviewedAt: now - 10*DAY, dueAt: now + 20*DAY, interval: 20 };
const dueNew = { id: 'ds-new', deckId: 'd1', schedulerState: 'new', dueAt: now };
const plan = { id: 'plan', date: new Date(now + 4*DAY).toISOString().slice(0,10), title: 'DS', scopes: [{ subject: 'Maths', chapters: [] }], allSubjects: false };
const deck = { id: 'd1', subject: 'Maths', chapter: 'Suites' };
t.setTestData([dueReview, dueNew], [plan], [deck]);
const original = { ...dueReview };
const due = t.getDueCards(now);
assert.ok(due.some(c => c.id === 'ds-new'), 'a new card is already normally due');
assert.ok(due.some(c => c.id === 'ds-review'), 'the DS overlay brings a threatened review forward');
assert.equal(dueReview.dueAt, original.dueAt, 'DS overlay must not mutate standard dueAt');
assert.equal(dueReview.fsrsStability, original.fsrsStability, 'DS overlay must not mutate FSRS stability');
// A fractional threshold interval must be rounded down for DS safety: rounding up can miss the last safe review day.
const boundaryCard = { id: 'ds-boundary', deckId: 'd1', schedulerState: 'review', fsrsStability: 8, fsrsDifficulty: 5, lastReviewedAt: now - 3*DAY, dueAt: now + 20*DAY, interval: 20 };
const boundaryPlan = { id: 'boundary-plan', date: new Date(now + 4*DAY).toISOString().slice(0,10), title: 'DS proche', scopes: [{ subject: 'Maths', chapters: [] }], allSubjects: false };
t.setTestData([boundaryCard], [boundaryPlan], [deck]);
assert.ok(t.getDueCards(now).some(c => c.id === 'ds-boundary'), 'DS target interval 3.22 days must be made available on day 3, not day 4');
// Removing the sole selected scope must not silently broaden a DS to all subjects.
t.setTestData([dueReview, dueNew], [{ ...plan, scopes: [], allSubjects: false }], [deck]);
assert.equal(t.getDueCards(now).some(c => c.id === 'ds-review'), false, 'deleted scope must remain empty');
assert.equal(t.scopeCards([], false).length, 0, 'an empty explicit scope must stay empty');
assert.equal(t.scopeCards([], true).length, 2, 'the all-subjects scope must include the complete library');
assert.deepEqual(Array.from(t.scopeCards([{ subject: 'Maths', chapters: ['d1'] }], false).map(c => c.id)), ['ds-review', 'ds-new']);
const futureCard = { id: 'future', dueAt: now + 5*DAY };
assert.equal(t.cardAvailableInSession(futureCard, now), false);
t.setEarlyIds(['future']);
assert.equal(t.cardAvailableInSession(futureCard, now), true, 'explicit DS session can show a future-due card once');
t.setEarlyIds([]);
assert.equal(t.cardAvailableInSession(futureCard, now), false, 'future card returns to its standard due date after first response');

// The renderer preserves arbitrary standard TeX and delegates its full syntax to MathJax.
const rich = t.renderRichText(String.raw`Formule : \(\overline{\mathbb{Z}}_{n}\) et \[\begin{aligned}u_{n+1}&=u_n+r\\v&=\mathrm{m}\cdot\mathrm{s}^{-2}\end{aligned}\]`);
assert.ok(rich.includes(String.raw`\(\overline{\mathbb{Z}}_{n}\)`));
assert.ok(rich.includes(String.raw`\[\begin{aligned}`));
assert.ok(t.PROMPT_IA.includes(String.raw`\overline{\mathbb{Z}}_n`));
assert.ok(t.PROMPT_IA.includes(String.raw`\theta = \frac{\pi}{3}`));
assert.ok(t.PROMPT_IA.includes(String.raw`\ce{H2O}`));
assert.ok(!t.PROMPT_IA.includes('SYMBOL_GROUPS'));
const parsed = t.parseFlashText(`#FLASHCARDS\n#SUBJECT: Mathématiques\n#CHAPTER: Maths expertes\n##CARD\nQ: Écrire \\(\\overline{\\mathbb{Z}}_{n}\\)\nA: \\(\\mathbb{Z}/n\\mathbb{Z}\\)\nTAGS: notation`);
assert.equal(parsed.cards.length, 1);
assert.ok(parsed.cards[0].question.includes('\\overline{\\mathbb{Z}}'));

// A chapter count and the chapter-review action use the exact same availability source.
test('chapter review launches every card counted as available', async () => {
  const dueAt = Date.now() - 1000;
  const now = Date.now();
  const dsPlan = { id: 'p1', date: new Date(now + 4*DAY).toISOString().slice(0,10), title: 'DS Maths', scopes: [{ subject: 'Maths', chapters: [] }], allSubjects: false };
  t.setTestData([
    { id: 'chapter-card-1', deckId: 'd1', question: 'Q1', answer: 'A1', dueAt, schedulerState: 'new' },
    { id: 'chapter-card-2', deckId: 'd1', question: 'Q2', answer: 'A2', dueAt, schedulerState: 'new' },
    { id: 'chapter-ds-early', deckId: 'd1', question: 'Carte DS anticipée', answer: 'A3', dueAt: now + 20*DAY, schedulerState: 'review', fsrsStability: 2, fsrsDifficulty: 7, lastReviewedAt: now - 10*DAY, interval: 20 },
    { id: 'other-card', deckId: 'd2', question: 'Q4', answer: 'A4', dueAt: now + DAY, schedulerState: 'new' }
  ], [dsPlan], [
    { id: 'd1', subject: 'Maths', chapter: 'Suites' },
    { id: 'd2', subject: 'Physique', chapter: 'Ondes' }
  ]);
  const expected = t.getDueCards().filter(card => card.deckId === 'd1').map(card => card.id);
  await t.reviewSpecificDeck('d1');
  assert.deepEqual(Array.from(t.getReviewOrder()).sort(), Array.from(expected).sort());
  assert.ok(main.innerHTML.includes('Q1') || main.innerHTML.includes('Q2') || main.innerHTML.includes('Carte DS anticipée'));
  assert.ok(expected.includes('chapter-ds-early'), 'DS overlay card with a future normal dueAt must be launchable from its chapter');
});

test('Pile du moment can actually display DS cards made available before their normal dueAt', () => {
  const now = Date.now();
  const dsCard = { id: 'pile-ds-early', deckId: 'd1', question: 'Carte prioritaire DS', answer: 'A', dueAt: now + 15*DAY, schedulerState: 'review', fsrsStability: 2, fsrsDifficulty: 7, lastReviewedAt: now - 10*DAY, interval: 15 };
  const plan = { id: 'p-ds', date: new Date(now + 4*DAY).toISOString().slice(0,10), title: 'DS', scopes: [{ subject: 'Maths', chapters: [] }], allSubjects: false };
  t.setTestData([dsCard], [plan], [{ id: 'd1', subject: 'Maths', chapter: 'Suites' }]);
  assert.ok(t.getDueCards(now).some(card => card.id === 'pile-ds-early'));
  t.startSpacedSession();
  assert.ok(main.innerHTML.includes('Carte prioritaire DS'), 'the counted DS card must be rendered, not left in a false waiting state');
  assert.equal(t.getReviewOrder().length, 1);
});

test('new cards expose all four Anki grades after reveal', () => {
  const dueAt = Date.now() - 1000;
  t.setTestData([{ id: 'new-card', deckId: 'd1', question: 'Nouvelle question', answer: 'Réponse', dueAt, schedulerState: 'new' }], [], [{ id: 'd1', subject: 'Maths', chapter: 'Suites' }]);
  t.startSpacedSession();
  t.setReveal(true);
  t.renderReview();
  for (const grade of ['again', 'hard', 'good', 'easy']) assert.ok(main.innerHTML.includes(`data-rating="${grade}"`), `missing ${grade} grade on a new card`);
});

test('session adds cards that become due while a learning step is waiting', () => {
  const now = Date.now();
  const pending = { id: 'pending-learning', deckId: 'd1', question: 'Étape en attente', answer: 'A', dueAt: now + 60000, schedulerState: 'learning', learningRemaining: 1 };
  const newlyDue = { id: 'newly-due', deckId: 'd1', question: 'Nouvelle carte disponible', answer: 'B', dueAt: now - 1000, schedulerState: 'new' };
  const newlyDueDs = { id: 'newly-due-ds', deckId: 'd1', question: 'Nouvelle carte DS', answer: 'C', dueAt: now + 15*DAY, schedulerState: 'review', fsrsStability: 2, fsrsDifficulty: 7, lastReviewedAt: now - 10*DAY, interval: 15 };
  const plan = { id: 'p-dynamic', date: new Date(now + 4*DAY).toISOString().slice(0,10), title: 'DS', scopes: [{ subject: 'Maths', chapters: [] }], allSubjects: false };
  const deck = { id: 'd1', subject: 'Maths', chapter: 'Suites' };
  t.setTestData([pending], [], [deck]);
  t.startSpacedSession([pending], false);
  t.setEarlyIds([]); // emulate the card having just been answered and re-queued for its next learning step
  t.setTestData([pending, newlyDue, newlyDueDs], [plan], [deck]);
  t.renderReview();
  assert.ok(main.innerHTML.includes('Nouvelle carte disponible') || main.innerHTML.includes('Nouvelle carte DS'));
  assert.ok(!main.innerHTML.includes('Petite pause.'));
  assert.equal(t.getReviewOrder().length, 3);
  assert.ok(t.getEarlyIds().includes('newly-due-ds'), 'newly due DS cards must be marked available even when their normal dueAt is later');
});
console.log('Scheduler + math/IA assertions passed.');


test('fuzz is stable for the same card/review count and changes after another answer', () => {
  const card = { id: 'stable-id', totalReviews: 4 };
  const one = t.cardFuzzFactor(card);
  const again = t.cardFuzzFactor(card);
  assert.equal(one, again);
  assert.ok(one >= 0 && one < 1);
  assert.notEqual(one, t.cardFuzzFactor({ ...card, totalReviews: 5 }));
});

test('dynamic card insertion waits for MathJax readiness and serializes typesetting', async () => {
  let ready = false;
  let typesetCount = 0;
  const order = [];
  window.MathJax = {
    startup: { promise: new Promise(resolve => setTimeout(() => { ready = true; resolve(); }, 5)) },
    typesetClear() { order.push('clear'); },
    async typesetPromise() { assert.equal(ready, true); order.push('typeset'); typesetCount += 1; }
  };
  t.setMainHTML('<span class="math-inline">\\(\\theta\\)</span>');
  t.setMainHTML('<span class="math-inline">\\(\\lambda\\)</span>');
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(typesetCount, 1, 'obsolete asynchronous view must not typeset after a newer view replaces it');
  assert.ok(order.includes('clear'));
  assert.ok(order.includes('typeset'));
});


test('AI LaTeX with single-dollar delimiters is normalized before MathJax', () => {
  const source = "La diffraction est nette lorsque la taille $a$ de l'ouverture ou de l'obstacle est de l'ordre de grandeur ou inférieure à la longueur d'onde ($a \\sim \\lambda$ ou $a \\ll \\lambda$).";
  const html = t.renderRichText(source);
  assert.match(html, /\\\(a\\\)/);
  assert.match(html, /\\\(a \\sim \\lambda\\\)/);
  assert.match(html, /\\\(a \\ll \\lambda\\\)/);
  assert.doesNotMatch(html, /\$a\$/);
});

test('FSRS settings accept multiple short steps but reject >= 24h steps', () => {
  assert.deepEqual(Array.from(t.parseStepInput('30s 1m 2h', [60])), [30,60,7200]);
  assert.throws(() => t.parseStepInput('1d', [60]), /Étape invalide/);
});
