/* FLASH V9 — application locale de flashcards. Aucune donnée n'est envoyée sur un serveur. */
'use strict';

const DB_NAME = 'flash-local-v5';
const DB_VERSION = 5; // upgrade non destructive : aucune base, carte ou révision n'est supprimée
const MAX_FILE_BYTES = 60 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;
const PROMPT_IA = String.raw`Tu es un professeur expert de Terminale générale (spécialité mathématiques, maths expertes et physique-chimie). Transforme le cours et la demande de l'élève en flashcards précises, autonomes et vérifiables.

OBJECTIF
- Suis strictement le périmètre demandé : ne résume pas tout le cours si l'élève ne demande qu'une partie.
- Selon la consigne, crée des cartes sur les définitions, propriétés, théorèmes, hypothèses, méthodes, démonstrations, interprétations physiques, unités, exemples et exercices réellement présents dans le document.
- Pour un exercice, sépare l'énoncé, les étapes essentielles du raisonnement et le résultat ; ne révèle pas la solution dans la question.
- Préserve les notations, conventions, indices, unités et noms utilisés dans le cours.

QUALITÉ PÉDAGOGIQUE
- Une carte = une seule idée ou une étape clairement délimitée. Pose une question qui oblige à retrouver l'information, pas à reconnaître une phrase.
- Réponse assez complète pour être exacte, mais concise. Ajoute les conditions d'application et les exceptions indispensables.
- Évite les doublons, les questions vagues, les réponses tautologiques et les faits inventés.
- Ne transforme pas une hypothèse en vérité générale. Si le cours est incomplet ou ambigu, ne comble pas le vide : signale-le dans la réponse.
- Le nombre de cartes dépend de la matière à apprendre ; ne fixe pas de quota arbitraire.

MATHS ET SCIENCES — RÈGLE IMPÉRATIVE
- Toutes les expressions mathématiques doivent être écrites en TeX/LaTeX compatible MathJax 3.2.1. Convention préférée : \( ... \) dans une phrase et \[ ... \] pour une formule isolée. Le moteur FLASH accepte aussi les cartes existantes en $ ... $ et $$ ... $$ et les normalise avant MathJax ; privilégie néanmoins la convention TeX avec antislash, plus sûre lorsqu'un texte contient des prix ou dollars.
- Ne laisse JAMAIS une commande TeX brute sans délimiteur (ex. \theta seul). Pour un dollar monétaire, écris \$ ou formule explicitement le montant en texte.
- Il n'existe aucun catalogue fermé de symboles : utilise librement les commandes TeX standard prises en charge par MathJax, lettres grecques, lettres calligraphiques et doubles, ensembles, flèches, accents, vecteurs, matrices, systèmes, sommes, produits, intégrales, limites, fractions, racines, indices, exposants, relations, opérateurs, tableaux alignés et environnements AMS.
- Utilise uniquement des commandes standard ou des extensions activées dans MathJax ; n'invente aucune macro personnelle. En physique, privilégie les notations TeX standard. En chimie, utilise \(\ce{...}\) seulement pour les formules chimiques.
- Chaque formule doit être équilibrée, contenir ses accolades et être complète. Les environnements (aligned, cases, matrix, pmatrix, bmatrix, etc.) doivent être ouverts et fermés dans la même formule.
- Exemples valides : \(\theta = \frac{\pi}{3}\), \(\vec{F}=m\vec{a}\), \(\mathbb{R}^{n}\), \(u_{n+1}=u_n+r\), \(\overline{\mathbb{Z}}_n\), \(\ce{H2O}\), puis une formule isolée \[\begin{aligned} f'(x)&=2x \\ f(x)&=x^2+C \end{aligned}\].
- Les symboles Unicode simples sont acceptés dans le texte, mais toute formule composée doit rester en TeX délimité.

FORMAT DE SORTIE OBLIGATOIRE
Réponds uniquement au format ci-dessous, sans introduction, conclusion, tableau, liste Markdown ni bloc de code. Répète matière et chapitre à chaque changement de groupe. Les réponses peuvent tenir sur plusieurs lignes.

#FLASHCARDS
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Par un terme initial et une relation, par exemple \(u_0=2\) et \(u_{n+1}=u_n+3\).
TAGS: définition; méthode
GROUP: identifiant-de-note (facultatif, identique pour les cartes sœurs)

DEMANDE DE L'ÉLÈVE ET COURS :
[COLLER ICI LA DEMANDE, PUIS LE COURS COMPLET]`

let dbPromise;
let allCards = [];
let allDecks = [];
let reviewLogCount = 0;
let view = 'home';
let reviewRevealed = false;
let editingCardId = null;
let editReturnDeckId = null;
let createMode = 'manual';
let libraryQuery = '';
let selectedDeckId = null;
let reviewSession = { reviewed: 0, total: 0 };
let createBatch = { count: 0, subject: '', chapter: '', deckId: null };
let storagePersisted = null;
let examPlans = [];
let reviewSetup = true;
let reviewMode = 'spaced';
let activeReviewCardId = null;
let reviewOrder = [];
let reviewEarlyIds = new Set();
let reviewStartedAt = 0;
let reviewStartedCardId = null;
let reviewWakeTimer = null;
let ratingInProgress = false;
let whiteStartedAt = 0;
let whiteStartedCardId = null;
const FSRS = window.FLASH_FSRS6;
const EXAM_CAMPAIGN = window.FLASH_EXAM_CAMPAIGN;
const MATH_DELIMITERS = window.FLASH_MATH_DELIMITERS;
const ANKI_RNG = window.FLASH_ANKI_RNG;
const ANKI_QUEUE = window.FLASH_ANKI_QUEUE;
const FSRS_OPTIMIZER = window.FLASH_FSRS_OPTIMIZER;
if (!FSRS || FSRS.VERSION !== 'FSRS-6.6.2-JS-f32') throw new Error('Le moteur FSRS-6.6.2 est introuvable.');
if (!EXAM_CAMPAIGN || EXAM_CAMPAIGN.VERSION !== '1.0.0') throw new Error('Le planificateur de préparation DS est introuvable.');
if (!MATH_DELIMITERS || !ANKI_RNG || !FSRS_OPTIMIZER || !ANKI_QUEUE) throw new Error('Un module de compatibilité FLASH V9 est introuvable.');
let schedulerSettings = { desiredRetention: 0.90, dsRetention: 0.95, learningSteps: [60, 600], relearningSteps: [600], dayRolloverHour: 4, maximumInterval: 36500, weights: Array.from(FSRS.DEFAULT_WEIGHTS), optimizerMeta: null, optimizerIgnoreBefore: '', buryNewSiblings: true, buryReviewSiblings: true, buryInterdayLearningSiblings: true, leechThreshold: 8, leechAction: 'suspend' };
let optimizerBusy = false;
let optimizerWorker = null;
let whiteSession = { queue: [], currentId: null, attempted: 0, failed: [] };
let expandedSubjects = new Set();
const objectUrls = new Map();

const main = document.getElementById('main-content');
const toastRegion = document.getElementById('toast-region');

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('cards')) database.createObjectStore('cards', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('decks')) database.createObjectStore('decks', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings', { keyPath: 'key' });
      const logs = database.objectStoreNames.contains('reviewLogs')
        ? request.transaction.objectStore('reviewLogs')
        : database.createObjectStore('reviewLogs', { keyPath: 'id' });
      if (!logs.indexNames.contains('byCard')) logs.createIndex('byCard', 'c', { unique: false });
      if (!logs.indexNames.contains('byReviewedAt')) logs.createIndex('byReviewedAt', 't', { unique: false });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Impossible d’ouvrir la base locale.'));
  });
  return dbPromise;
}

async function dbGetAll(storeName) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, 'readonly').objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

async function dbCount(storeName) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, 'readonly').objectStore(storeName).count();
    request.onsuccess = () => resolve(Number(request.result) || 0);
    request.onerror = () => reject(request.error);
  });
}

async function dbGet(storeName, key) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, 'readonly').objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function dbPut(storeName, value) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(value);
    transaction.oncomplete = () => resolve(value);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Enregistrement annulé.'));
  });
}

async function dbDelete(storeName, key) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).delete(key);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}

async function deleteCardsAndLogs(cardIds) {
  const ids = [...new Set(cardIds)].filter(Boolean);
  if (!ids.length) return;
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['cards', 'reviewLogs'], 'readwrite');
    const cards = transaction.objectStore('cards');
    const logs = transaction.objectStore('reviewLogs');
    const byCard = logs.index('byCard');
    for (const id of ids) {
      cards.delete(id);
      const request = byCard.getAllKeys(IDBKeyRange.only(id));
      request.onsuccess = () => { for (const key of request.result || []) logs.delete(key); };
    }
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Suppression des cartes ou de leur historique impossible.'));
    transaction.onabort = () => reject(transaction.error || new Error('Suppression annulée.'));
  });
}

// Card state and its review event are committed atomically. Compact field names
// keep the append-only history small while preserving the data needed for replay.
async function saveReviewAtomically(card, log, siblingUpdates = []) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['cards', 'reviewLogs'], 'readwrite');
    const cardStore = transaction.objectStore('cards');
    cardStore.put(card);
    for (const sibling of siblingUpdates) cardStore.put(sibling);
    transaction.objectStore('reviewLogs').put(log);
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('Échec de l’enregistrement de la révision.'));
    transaction.onabort = () => reject(transaction.error || new Error('Révision annulée : données non enregistrées.'));
  });
}

async function refreshData({ refreshLogs = true } = {}) {
  let [cards, decks, logCount] = await Promise.all([dbGetAll('cards'), dbGetAll('decks'), refreshLogs ? dbCount('reviewLogs') : Promise.resolve(reviewLogCount)]);
  const nowForBurialExpiry = Date.now();
  const expiredBurials = cards.filter(card =>
    (card.queueState === ANKI_QUEUE.STATUS.SCHED_BURIED || card.queueState === ANKI_QUEUE.STATUS.USER_BURIED)
    && Number(card.buriedUntil) <= nowForBurialExpiry
  );
  if (expiredBurials.length) {
    const expiredIds = new Set(expiredBurials.map(card => card.id));
    cards = cards.map(card => expiredIds.has(card.id) ? ANKI_QUEUE.unbury(card) : card);
    for (const card of cards.filter(item => expiredIds.has(item.id))) await dbPut('cards', card);
  }

  // V6.3 used the same reference weights but clamped initial Easy difficulty
  // before mean reversion. When a complete old review log exists, replay it
  // with the corrected V7 implementation; otherwise preserve the stored memory.
  const legacyFsrsCards = cards.filter(card =>
    (card.memoryModel === 'FSRS-6.6.2-JS' || card.schedulerVersion === 'FSRS-6.6.2-JS')
    && Number(card.fsrsStability) > 0 && Number(card.fsrsDifficulty) > 0
  );
  if (legacyFsrsCards.length) {
    const history = await dbGetAll('reviewLogs');
    const byCard = new Map();
    for (const log of history) {
      if (log?.c && log.k === 's' && log.m === 'FSRS-6.6.2-JS' && [1,2,3,4].includes(Number(log.g))) {
        if (!byCard.has(log.c)) byCard.set(log.c, []);
        byCard.get(log.c).push(log);
      }
    }
    for (const card of legacyFsrsCards) {
      const events = (byCard.get(card.id) || []).sort((a,b) => Number(a.t) - Number(b.t));
      const complete = events.length > 0
        && Number(card.totalReviews) > 0
        && events.length === Number(card.totalReviews)
        && Number(events[events.length - 1].t) === Number(card.lastReviewedAt);
      if (complete) {
        let memory = null;
        for (const event of events) memory = FSRS.step(memory, Number(event.g), Math.max(0, Number(event.e) || 0), schedulerSettings.weights);
        card.fsrsStability = memory.stability;
        card.fsrsDifficulty = memory.difficulty;
        card.memoryMigration = 'replayed-complete-history-v8';
      } else {
        card.memoryMigration = 'legacy-memory-preserved-incomplete-history';
      }
      card.memoryModel = FSRS.VERSION;
      card.schedulerVersion = FSRS.VERSION;
      await dbPut('cards', card);
    }
  }

  // Backward-compatible migration: preserve cards, media, due dates and history.
  for (const card of cards) {
    let changed = false;
    if (!card.schedulerState) { card.schedulerState = schedulerStateOf(card); changed = true; }
    if (card.schedulerState === 'learning' && !Number.isFinite(Number(card.learningRemaining))) { card.learningRemaining = 2; changed = true; }
    if (card.schedulerState === 'relearning' && !Number.isFinite(Number(card.learningRemaining))) { card.learningRemaining = 1; changed = true; }
    if (!card.schedulerVersion) { card.schedulerVersion = FSRS.VERSION; changed = true; }
    if (!card.fsrsCardId) { card.fsrsCardId = ANKI_RNG.stableCardId(card.id).toString(); changed = true; }
    if (card.dueAt == null) { card.dueAt = Date.now(); changed = true; }
    if (changed) await dbPut('cards', card);
  }

  // V1 allowed several named piles for the same subject/chapter. V2 merges
  // those legacy piles into one subject + chapter group without deleting cards.
  const canonicalByGroup = new Map();
  const redirect = new Map();
  const duplicateDeckIds = [];
  const normalize = (value, fallback) => String(value || fallback).trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('fr');
  for (const deck of decks) {
    const groupKey = `${normalize(deck.subject, 'Sans matière')}\u0000${normalize(deck.chapter, 'Sans chapitre')}`;
    const canonical = canonicalByGroup.get(groupKey);
    if (!canonical) canonicalByGroup.set(groupKey, deck);
    else {
      redirect.set(deck.id, canonical.id);
      duplicateDeckIds.push(deck.id);
    }
  }
  if (redirect.size) {
    for (const card of cards) {
      const targetId = redirect.get(card.deckId);
      if (targetId) {
        card.deckId = targetId;
        await dbPut('cards', card);
      }
    }
    for (const duplicateId of duplicateDeckIds) await dbDelete('decks', duplicateId);
    decks = decks.filter((deck) => !duplicateDeckIds.includes(deck.id));
  }

  allCards = cards;
  allDecks = decks;
  reviewLogCount = logCount;
  allCards.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  allDecks.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  updateNavCount();
}

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function safeURL(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function linkArray(text) {
  return String(text || '').split(/[\n,;]+/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const candidate = /^https?:\/\//i.test(part) ? part : `https://${part}`;
    return safeURL(candidate);
  }).filter(Boolean);
}

function showToast(message, duration = 2600) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastRegion.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

function dateLabel(timestamp) {
  if (!timestamp) return 'Jamais';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(timestamp));
}

function localDateInputValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0,10);
}

function fullDateLabel(date = new Date()) {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

function localDayStart(timestamp = Date.now()) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

// Anki-compatible day boundary: by default, a new review day begins at 04:00.
function schedulerDayStart(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const hour = clamp(Number(schedulerSettings.dayRolloverHour ?? 4), 0, 23);
  date.setHours(hour, 0, 0, 0);
  if (timestamp < date.getTime()) date.setDate(date.getDate() - 1);
  return date.getTime();
}

function schedulerElapsedDays(lastReviewedAt, now = Date.now()) {
  if (!lastReviewedAt) return 0;
  return Math.max(0, Math.floor((schedulerDayStart(now) - schedulerDayStart(lastReviewedAt)) / DAY));
}

function schedulerStateOf(card) {
  const known = ['new', 'learning', 'review', 'relearning'];
  if (known.includes(card?.schedulerState)) return card.schedulerState;
  if (Number(card?.fsrsStability) > 0 && Number(card?.fsrsDifficulty) > 0) {
    return Number(card?.interval) > 0 ? 'review' : 'relearning';
  }
  return 'new';
}

function normalizeStepSeconds(value, fallback) {
  const raw = Array.isArray(value) ? value : fallback;
  const steps = raw.map(item => Math.floor(Number(item))).filter(item => Number.isFinite(item) && item > 0 && item < 86400).slice(0, 4);
  return steps.length ? steps : fallback.slice();
}

function parseStepInput(value, fallback) {
  const tokens = String(value || '').trim().split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) return fallback.slice();
  const steps = [];
  for (const token of tokens) {
    const match = /^(\d+(?:[.,]\d+)?)(s|m|h)$/i.exec(token);
    if (!match) throw new Error(`Étape invalide : ${token}. Utilise par exemple 30s, 1m ou 2h.`);
    const amount = Number(match[1].replace(',', '.'));
    const seconds = Math.round(amount * (match[2].toLowerCase() === 's' ? 1 : match[2].toLowerCase() === 'm' ? 60 : 3600));
    if (!(seconds > 0 && seconds < 86400)) throw new Error('Les étapes d’apprentissage doivent être comprises entre 1 seconde et 23 h 59 min.');
    steps.push(seconds);
  }
  if (steps.length > 4) throw new Error('Quatre étapes maximum sont autorisées.');
  return steps;
}

function formatStepSeconds(steps) {
  return steps.map(seconds => seconds % 3600 === 0 ? `${seconds / 3600}h` : seconds % 60 === 0 ? `${seconds / 60}m` : `${seconds}s`).join(' ');
}

function normalizeSchedulerSettings(value) {
  const source = value && typeof value === 'object' ? value : {};
  const weights = Array.isArray(source.weights) && source.weights.length === 21 && source.weights.every(item => Number.isFinite(Number(item)))
    ? FSRS_OPTIMIZER.clipParameters(source.weights.map(Number), normalizeStepSeconds(source.relearningSteps, [600]).length, true).map(FSRS.f32)
    : Array.from(FSRS.DEFAULT_WEIGHTS);
  return {
    desiredRetention: clamp(Number(source.desiredRetention) || 0.90, 0.70, 0.97),
    dsRetention: clamp(Number(source.dsRetention) || 0.95, 0.75, 0.98),
    learningSteps: normalizeStepSeconds(source.learningSteps, [60, 600]),
    relearningSteps: normalizeStepSeconds(source.relearningSteps, [600]),
    dayRolloverHour: clamp(Number.isFinite(Number(source.dayRolloverHour)) ? Number(source.dayRolloverHour) : 4, 0, 23),
    maximumInterval: clamp(Number(source.maximumInterval) || 36500, 1, 36500),
    weights,
    optimizerMeta: source.optimizerMeta && typeof source.optimizerMeta === 'object' ? source.optimizerMeta : null,
    optimizerIgnoreBefore: /^\d{4}-\d{2}-\d{2}$/.test(String(source.optimizerIgnoreBefore || '')) ? String(source.optimizerIgnoreBefore) : '',
    buryNewSiblings: source.buryNewSiblings !== false,
    buryReviewSiblings: source.buryReviewSiblings !== false,
    buryInterdayLearningSiblings: source.buryInterdayLearningSiblings !== false,
    leechThreshold: clamp(Math.trunc(Number(source.leechThreshold ?? 8) || 0), 0, 100),
    leechAction: source.leechAction === 'tag' ? 'tag' : 'suspend'
  };
}

function optimizerReviewLogs(logs) {
  const cutoff = schedulerSettings.optimizerIgnoreBefore ? new Date(`${schedulerSettings.optimizerIgnoreBefore}T00:00:00`).getTime() : 0;
  return logs.filter(log => log && log.k === 's' && [1,2,3,4].includes(Number(log.g)) && (!cutoff || Number(log.t) >= cutoff));
}

function buildExamCampaign(plan, now = Date.now()) {
  const cards = scopeCards(plan.scopes || [], Boolean(plan.allSubjects));
  const weights = schedulerSettings.weights;
  const weightedFSRS = {
    step: (memory, grade, elapsed) => FSRS.step(memory, grade, elapsed, weights),
    retrievability: (stability, elapsed) => FSRS.retrievability(stability, elapsed, weights),
    nextInterval: (stability, retention) => FSRS.nextInterval(stability, retention, weights)
  };
  return EXAM_CAMPAIGN.build(plan, cards, {
    fsrs: weightedFSRS,
    now,
    dayStart: schedulerDayStart,
    dateKey: timestamp => localDateInputValue(new Date(timestamp)),
    stateOf: schedulerStateOf,
    retention: schedulerSettings.dsRetention,
    maxForecastReviews: 16
  });
}

function schedulerNextDayStart(timestamp = Date.now()) { const date = new Date(schedulerDayStart(timestamp)); date.setDate(date.getDate() + 1); return date.getTime(); }
function cardQueueStatus(card, now = Date.now()) { return ANKI_QUEUE.queueStatus(card, now); }
function isCardEnabled(card, now = Date.now()) { const deck = getDeck(card?.deckId); return Boolean(card && ANKI_QUEUE.isAvailable(card, now, deck?.suspended === true)); }

function getDueCards(now = Date.now()) {
  const filter = window.__flashReviewFilter;
  const entries = new Map();
  const dsReasons = new Map();
  const todayStart = schedulerDayStart(now);
  const todayKey = localDateInputValue(new Date(now));
  for (const card of allCards) {
    if (isCardEnabled(card, now) && (Number(card.dueAt) || 0) <= now && (!filter || filter.has(card.id))) {
      entries.set(card.id, { card, sortAt: Number(card.dueAt) || 0, ds: false });
    }
  }

  // DS campaign is a forecast, never a mutation of the real FSRS scheduler.
  // Only cards planned for the current study day are added to the normal queue.
  const campaigns = new Map();
  const upcoming = [...examPlans]
    .filter(plan => plan.date && plan.date >= localDateInputValue(new Date(now)))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const plan of upcoming) {
    const campaign = buildExamCampaign(plan, now);
    campaigns.set(plan.id, campaign);
    for (const task of campaign.tasks) {
      if (task.date !== todayKey) continue;
      const card = allCards.find(item => item.id === task.cardId);
      if (!card || !isCardEnabled(card, now) || (filter && !filter.has(card.id))) continue;
      // Do not pull back a card already answered during the current Anki day.
      if (card.lastReviewedAt && schedulerDayStart(card.lastReviewedAt) >= todayStart) continue;
      const existing = entries.get(card.id);
      if (!existing) entries.set(card.id, { card, sortAt: todayStart, ds: true, plan, task });
      else existing.ds = true;
      const currentReason = dsReasons.get(card.id);
      if (!currentReason || plan.date < currentReason.date) {
        dsReasons.set(card.id, { date: plan.date, title: plan.title || 'DS', phase: task.kind, sequence: task.sequence });
      }
    }
  }
  window.__flashDSReasons = dsReasons;
  window.__flashExamCampaigns = campaigns;
  return [...entries.values()]
    .sort((a, b) => a.sortAt - b.sortAt || (Number(b.card.fsrsDifficulty) || 0) - (Number(a.card.fsrsDifficulty) || 0))
    .map(entry => entry.card);
}
function updateNavCount() {
  const counter = document.getElementById('nav-due-count');
  if (counter) {
    const count = getDueCards().length;
    counter.textContent = count > 99 ? '99+' : String(count);
    counter.hidden = count === 0;
  }
}

function setView(nextView) {
  if (nextView !== 'review') {
    reviewEarlyIds.clear();
    window.__flashReviewFilter = null;
    if (reviewWakeTimer) { clearTimeout(reviewWakeTimer); reviewWakeTimer = null; }
  }
  if (nextView === 'review') {
    reviewSetup = true; reviewMode = 'spaced';
    reviewOrder = []; activeReviewCardId = null;
    window.__flashReviewFilter = null;
    const due = getDueCards();
    reviewSession = { reviewed: 0, total: due.length };
    reviewRevealed = false;
  }
  if (nextView === 'create') {
    selectedDeckId = null;
    editingCardId = null; editReturnDeckId = null;
    createMode = 'manual';
    createBatch = { count: 0, subject: '', chapter: '', deckId: null };
  } else if (nextView !== 'library') {
    selectedDeckId = null;
  }
  view = nextView;
  document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === nextView));
  render();
  window.scrollTo(0, 0);
}

function getDeck(deckId) { return allDecks.find((deck) => deck.id === deckId) || null; }
function getDeckName(deckId) {
  const deck = getDeck(deckId);
  return deck ? `${deck.subject} · ${deck.chapter}` : 'Classement indisponible';
}
function deckTitle(deck) { return `${deck.subject || 'Sans matière'} · ${deck.chapter || 'Sans chapitre'}`; }

function getCardUrl(cardId, side, index, media) {
  const key = `${cardId}-${side}-${index}`;
  if (!objectUrls.has(key)) objectUrls.set(key, URL.createObjectURL(media.blob));
  return objectUrls.get(key);
}

function mediaHTML(card, side) {
  const files = card[`${side}Media`] || [];
  if (!files.length) return '';
  const items = files.map((media, index) => {
    const url = getCardUrl(card.id, side, index, media);
    const mime = media.type || media.blob?.type || '';
    if (mime.startsWith('image/')) return `<img src="${url}" alt="${esc(media.name || 'Image jointe')}" loading="lazy">`;
    if (mime.startsWith('audio/')) return `<audio controls preload="metadata" src="${url}"></audio>`;
    if (mime.startsWith('video/')) return `<video controls playsinline preload="metadata" src="${url}"></video>`;
    return `<a class="media-file" href="${url}" download="${esc(media.name || 'fichier')}">↧ ${esc(media.name || 'Fichier joint')}</a>`;
  }).join('');
  return `<div class="card-media">${items}</div>`;
}

function linksHTML(links) {
  if (!Array.isArray(links) || !links.length) return '';
  return `<div class="card-links">${links.map((link, index) => {
    const url = safeURL(link);
    return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ Lien ${index + 1}</a>` : '';
  }).join('')}</div>`;
}

function renderRichText(value) {
  return MATH_DELIMITERS.render(String(value ?? ''), esc);
}

// Dynamic screens must wait for the real MathJax startup, not merely for the
// configuration object (which exists before the TeX engine is ready).
let mainRenderVersion = 0;
let mathTypesetChain = Promise.resolve();
function showMathRenderError(version, reason) {
  if (version !== mainRenderVersion || !main.querySelector('.math-inline, .math-block')) return;
  if (!main.querySelector('.math-render-warning')) {
    const warning = document.createElement('div');
    warning.className = 'math-render-warning';
    warning.setAttribute('role', 'status');
    warning.textContent = 'Le moteur de formules n’a pas pu démarrer. Le texte TeX est conservé ; rouvre FLASH après avoir vérifié les fichiers hors ligne.';
    main.prepend(warning);
  }
  console.error('Échec du rendu MathJax :', reason);
}
function setMainHTML(html) {
  const version = ++mainRenderVersion;
  const previousMathJax = window.MathJax;
  try { previousMathJax?.typesetClear?.([main]); } catch {}
  main.innerHTML = html;
  if (!main.querySelector('.math-inline, .math-block')) return;

  mathTypesetChain = mathTypesetChain.catch(() => {}).then(async () => {
    if (version !== mainRenderVersion) return;
    const mathJax = window.MathJax;
    if (!mathJax) throw new Error('Configuration MathJax absente.');
    if (mathJax.startup?.promise) await mathJax.startup.promise;
    if (version !== mainRenderVersion) return;
    if (typeof mathJax.typesetPromise !== 'function') throw new Error('MathJax est configuré mais son moteur TeX n’est pas chargé.');
    mathJax.typesetClear?.([main]);
    await mathJax.typesetPromise([main]);
    if (version === mainRenderVersion) main.classList.add('math-ready');
  }).catch(error => showMathRenderError(version, error));
}
function cardSideHTML(card, side) {
  const text = side === 'question' ? card.question : card.answer;
  const links = side === 'question' ? card.questionLinks : card.answerLinks;
  return `<div class="card-text">${renderRichText(text)}</div>${mediaHTML(card, side)}${linksHTML(links)}`;
}

function render() {
  document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  if (view === 'home') renderHome();
  else if (view === 'review') renderReview();
  else if (view === 'library') renderLibrary();
  else if (view === 'create') renderCreate();
  else if (view === 'settings') renderSettings();
}

function renderHome() {
  const due = getDueCards();
  const nextExam = [...examPlans].filter(plan => new Date(`${plan.date}T23:59:59`).getTime() >= Date.now()).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const exam = nextExam ? ` · DS le ${new Date(nextExam.date+'T12:00:00').toLocaleDateString('fr-FR')}` : '';
  setMainHTML(`<div class="page-heading"><div><div class="eyebrow">TON ESPACE DE RÉVISION</div><h1>FLASH.</h1><p class="subtitle">${esc(fullDateLabel())}${esc(exam)}</p></div></div>
    <button type="button" class="hero-card hero-card-large" data-action="start-review" aria-label="Commencer la pile du moment, ${due.length} cartes disponibles" ${due.length?'':'disabled'}><span class="hero-top"><span class="hero-label">Pile du moment</span><span class="hero-date">Toutes matières confondues</span></span>
    <span class="hero-number">${due.length}</span><span class="hero-caption">${due.length===1?'carte à réviser':'cartes à réviser'}</span>
    <span class="hero-footer"><span class="hero-meta">${allCards.length} cartes · ${allDecks.length} chapitres</span><span class="primary-button">Commencer →</span></span></button>`);
}

function deckRowHTML(deck) {
  const cards = allCards.filter((card) => card.deckId === deck.id);
  const due = getDueCards().filter((card) => card.deckId === deck.id).length;
  return `<button class="deck-card deck-card-button" data-action="open-deck" data-id="${esc(deck.id)}"><div class="deck-symbol">▤</div><div class="deck-info"><strong>${esc(deck.chapter || 'Sans chapitre')}</strong><small>${esc(deck.subject)} · ${cards.length} cartes</small></div><span class="deck-due">${due ? `${due} dues` : 'À jour'}</span></button>`;
}

function renderScopePicker(prefix) {
  const subjects = [...new Set(allDecks.map(deck => deck.subject || 'Sans matière'))].sort((a,b)=>a.localeCompare(b,'fr'));
  if (!subjects.length) return `<p class="inline-note">Ajoute d'abord des cartes dans ta bibliothèque.</p>`;
  return `<div class="scope-picker" id="${prefix}-scope-picker">${subjects.map(subject => {
    const decks = allDecks.filter(deck => (deck.subject || 'Sans matière') === subject).sort((a,b)=>(a.chapter||'').localeCompare(b.chapter||'','fr'));
    return `<section class="scope-subject"><label class="scope-matter"><input type="checkbox" data-scope-subject="${esc(subject)}"><span><strong>${esc(subject)}</strong><small>Matière entière</small></span></label><details class="scope-chapter-details"><summary>Choisir parmi ${decks.length} chapitre(s)</summary><div class="scope-chapters">${decks.map(deck=>`<label class="scope-chapter"><input type="checkbox" data-scope-chapter="${esc(deck.id)}"><span>${esc(deck.chapter || 'Sans chapitre')}</span></label>`).join('')}</div></details></section>`;
  }).join('')}</div>`;
}

function collectScopes(prefix) {
  const root = document.getElementById(`${prefix}-scope-picker`);
  if (!root) return [];
  const scopes = [];
  root.querySelectorAll('.scope-subject').forEach(group => {
    const whole = group.querySelector('[data-scope-subject]');
    const chapters = [...group.querySelectorAll('[data-scope-chapter]:checked')].map(input => input.dataset.scopeChapter);
    if (whole?.checked) scopes.push({ subject: whole.dataset.scopeSubject, chapters: [] });
    else if (chapters.length) {
      const subject = group.querySelector('[data-scope-subject]')?.dataset.scopeSubject || '';
      const total = group.querySelectorAll('[data-scope-chapter]').length;
      scopes.push({ subject, chapters: chapters.length === total ? [] : chapters });
    }
  });
  return scopes;
}

function scopeLabel(scopes, allSubjects = false) {
  if (allSubjects) return 'Toutes les matières';
  if (!scopes?.length) return 'Aucun contenu sélectionné';
  return scopes.map(scope => {
    if (!scope.chapters?.length) return `${scope.subject} (matière entière)`;
    const names = scope.chapters.map(id => getDeck(id)?.chapter).filter(Boolean);
    return `${scope.subject} (${names.join(', ')})`;
  }).join(' · ');
}

function renderExamList(now = Date.now()) {
  const upcoming = examPlans.filter(plan => plan.date >= localDateInputValue(new Date(now)));
  if (!upcoming.length) return `<div class="empty-exams"><p>Aucun DS à venir pour le moment.</p></div>`;
  return [...upcoming].sort((a, b) => a.date.localeCompare(b.date)).map(plan => {
    const left = Math.round((new Date(`${plan.date}T12:00:00`).getTime() - new Date(`${localDateInputValue(new Date(now))}T12:00:00`).getTime()) / DAY);
    const status = left <= 0 ? "Aujourd'hui" : `J-${left}`;
    const program = scopeCards(plan.scopes || [], Boolean(plan.allSubjects));
    const campaign = buildExamCampaign(plan, now);
    const previewDays = campaign.byDay.slice(0, 7);
    const timeline = previewDays.length
      ? `<ol class="campaign-timeline">${previewDays.map(day => `<li><span class="campaign-day">${day.date === campaign.today ? 'Aujourd’hui' : new Date(`${day.date}T12:00:00`).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})}</span><strong>${day.total} révision(s)</strong><small>${day.newCards ? `${day.newCards} nouvelle(s) · ` : ''}${day.reviews + day.learning} répétition(s)</small></li>`).join('')}</ol>${campaign.byDay.length > 7 ? `<p class="inline-note">+ ${campaign.byDay.length - 7} autre(s) jour(s) de révision prévus.</p>` : ''}`
      : `<p class="inline-note">Aucune répétition supplémentaire n'est actuellement nécessaire avant cette date selon la cible de ${Math.round(campaign.retention*100)} %.</p>`;
    return `<article class="exam-item exam-item-v7"><div class="exam-item-date"><strong>${new Date(plan.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short'})}</strong><small>${status}</small></div><div class="exam-item-info"><strong>${esc(plan.title || 'Devoir surveillé')}</strong><small>${esc(scopeLabel(plan.scopes, plan.allSubjects))} · ${program.length} carte(s)</small><div class="campaign-metrics"><span><b>${campaign.tasksToday}</b> aujourd'hui</span><span><b>${campaign.totalTasks}</b> révisions prévues</span><span><b>${campaign.atRiskCards}</b> à consolider</span></div></div><div class="exam-item-actions"><button class="exam-review-button" data-action="review-exam" data-id="${esc(plan.id)}" ${program.length ? '' : 'disabled'}>${program.length ? 'Réviser tout' : 'Programme vide'}</button><button class="mini-button exam-delete" data-action="delete-exam" data-id="${esc(plan.id)}" aria-label="Supprimer ce DS">×</button></div><details class="campaign-details"><summary>Voir le programme prévisionnel</summary><p class="campaign-assumption">${esc(campaign.assumptions || 'La prévision est recalculée après les réponses réelles.')}</p>${timeline}</details></article>`;
  }).join('');
}
function renderReview() {
  if (reviewWakeTimer) { clearTimeout(reviewWakeTimer); reviewWakeTimer = null; }
  if (reviewSetup) {
    setMainHTML(`<div class="page-heading"><div><div class="eyebrow">RÉVISIONS</div><h1>Pile du moment.</h1><p class="subtitle">Toutes tes cartes disponibles, sans quota quotidien ni limite de session.</p></div></div>
    <section class="form-card exam-panel"><div class="section-head"><h2>Programmer un DS</h2><span class="eyebrow">ÉCHÉANCE</span></div>
      <div class="field"><label for="exam-title">Nom du DS (facultatif)</label><input id="exam-title" type="text" maxlength="60" placeholder="Ex. DS de mathématiques"></div>
      <div class="field exam-date-field"><label for="exam-date">Date du DS</label><input id="exam-date" type="date" min="${localDateInputValue()}" value=""></div>
      <div class="field"><label>Matières et chapitres concernés</label><p class="inline-note">Coche une matière pour tout inclure, ou sélectionne seulement certains chapitres. Tu peux combiner plusieurs matières. Laisse tout décoché uniquement si tu souhaites inclure toute la bibliothèque.</p>${renderScopePicker('exam')}</div>
      <button class="primary-button" data-action="save-exam">Ajouter ce DS</button>
      <p class="inline-note">FLASH construit une prévision jour par jour pour les cartes de ce programme, puis la recalcule après chaque réponse réelle. Le calendrier FSRS reste indépendant et aucun quota ne bloque tes révisions.</p></section>
    <section class="section"><div class="section-head"><h2>DS à venir</h2><span class="eyebrow">SUIVI</span></div><div class="exam-list">${renderExamList()}</div></section>
    <section class="section"><h2>Révision espacée</h2><button class="hero-card review-launch" data-action="start-spaced"><strong>Commencer la pile du moment</strong><span>${getDueCards().length} cartes disponibles · aucune limite de révision</span></button></section>
    <section class="section"><h2>Révision blanche</h2><div class="form-card"><p class="inline-note">Choisis librement plusieurs matières et chapitres. Une matière cochée sans chapitre sélectionné inclut toute la matière ; ne rien cocher inclut toutes les matières. Les cartes ratées reviennent en fin de pile, sans modifier leur planification FSRS.</p>
      <div class="field"><label>Matières et chapitres</label>${renderScopePicker('white')}</div>
      <button class="primary-button" data-action="start-white">Lancer la révision blanche</button></div></section>`);
    return;
  }
  if(reviewMode==='white') return renderWhiteReview();

  const now = Date.now();
  const queuedIds = new Set(reviewOrder);
  const newlyAvailable = getDueCards(now).filter(item => !queuedIds.has(item.id));
  if (newlyAvailable.length) {
    reviewOrder.push(...newlyAvailable.map(item => item.id));
    for (const item of newlyAvailable) if ((Number(item.dueAt) || 0) > now) reviewEarlyIds.add(item.id);
    reviewSession.total += newlyAvailable.length;
  }
  const queuedCards = reviewOrder.map(id => allCards.find(card => card.id === id)).filter(card => card && isCardEnabled(card, now));
  const card = queuedCards.find(item => cardAvailableInSession(item, now)) || null;

  if(!card) {
    const pending = queuedCards.filter(item => !cardAvailableInSession(item, now)).sort((a,b) => a.dueAt - b.dueAt);
    if (pending.length) {
      const next = pending[0];
      const waitMs = Math.max(0, next.dueAt - now);
      const waitLabel = waitMs < 60000 ? 'moins d’une minute' : waitMs < 3600000 ? `${Math.ceil(waitMs/60000)} min` : `${Math.floor(waitMs/3600000)} h ${Math.ceil((waitMs%3600000)/60000)} min`;
      setMainHTML(`<div class="page-heading"><div><div class="eyebrow">APPRENTISSAGE EN COURS</div><h1>Petite pause.</h1><p class="subtitle">Toutes les autres cartes de ta session sont traitées.</p></div><button class="ghost-button" data-action="review-setup">Quitter</button></div>
        <section class="form-card learning-wait-card"><div class="learning-wait-icon">◷</div><h2>Prochaine étape dans ${waitLabel}</h2><p class="subtitle">Une carte revient automatiquement dès que son étape d’apprentissage ou de réapprentissage arrive à échéance. Tu peux laisser FLASH ouvert.</p><div class="stats-row"><span>Cartes en attente</span><strong>${pending.length}</strong></div><div class="stats-row"><span>Réponses effectuées</span><strong>${reviewSession.reviewed}</strong></div><button class="secondary-button" data-action="review-setup">Terminer cette session</button></section>`);
      reviewWakeTimer = setTimeout(() => {
        if (view === 'review' && !reviewSetup && reviewMode === 'spaced') renderReview();
      }, Math.min(Math.max(500, waitMs + 100), 2147480000));
      return;
    }
    const remaining = getDueCards().length;
    setMainHTML(`<div class="page-heading"><div><div class="eyebrow">PILE DU MOMENT</div><h1>Pile du moment terminée.</h1><p class="subtitle">${reviewSession.reviewed} réponse(s) effectuée(s).</p></div></div><div class="empty-state"><p>${remaining ? `${remaining} carte(s) sont encore disponibles.` : 'Tu as terminé toutes les cartes actuellement dues et prévues par tes DS.'}</p>${remaining?`<button class="primary-button" data-action="continue-spaced">Continuer les révisions →</button>`:''}<button class="secondary-button" data-action="review-setup">Retour aux révisions</button></div>`);
    return;
  }

  activeReviewCardId=card.id;
  if (reviewStartedCardId !== card.id) { reviewStartedCardId = card.id; reviewStartedAt = Date.now(); }
  const deck=getDeck(card.deckId);
  const total=Math.max(reviewSession.total||queuedCards.length, reviewSession.reviewed + queuedCards.length);
  reviewSession.total = total;
  const elapsedForDisplay = schedulerElapsedDays(card.lastReviewedAt, Date.now());
  const recallEstimate = Number(card.fsrsStability) > 0 && card.lastReviewedAt
    ? `Rappel estimé : ${Math.round(fsrsRetrievability(card.fsrsStability, elapsedForDisplay) * 100)} %`
    : (schedulerStateOf(card) === 'new' ? 'Nouvelle carte' : 'En apprentissage');
  const dsReason = window.__flashDSReasons?.get(card.id);
  const stateLabel = ({ new: 'Nouvelle', learning: 'Apprentissage', review: 'Révision', relearning: 'Réapprentissage' })[schedulerStateOf(card)];
  setMainHTML(`<div class="page-heading"><div><div class="eyebrow">PILE DU MOMENT</div><h1>À toi de jouer.</h1><p class="subtitle">${esc(deck?deck.subject+' · '+deck.chapter:'')}</p></div><button class="ghost-button" data-action="review-setup">Quitter</button></div>
  <div class="review-progress"><span>${queuedCards.length} dans cette session</span><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,Math.round(100*(reviewSession.reviewed)/Math.max(1,total)))}%"></div></div><span>${reviewSession.reviewed}/${total}</span></div>
  <div class="card-stack"><article class="flashcard"><div class="card-meta"><span class="card-tag">${esc(deck?deck.subject+' · '+deck.chapter:'')}</span><span>${esc(stateLabel)} · ${esc(recallEstimate)}</span></div>${dsReason?`<div class="ds-priority-note">Préparation DS · ${esc(dsReason.title)} · ${esc(dsReason.phase === 'new' ? 'découverte' : dsReason.phase === 'learning' || dsReason.phase === 'relearning' ? 'étape courte' : 'révision prévue')}</div>`:''}<div class="card-side-label">QUESTION</div>${cardSideHTML(card,'question')}${reviewRevealed?`<hr class="separator"><div class="card-side-label">RÉPONSE</div>${cardSideHTML(card,'answer')}`:''}</article></div>
  ${reviewRevealed?`<div class="rating-grid"><button class="rating-button again" data-action="rate" data-rating="again"><strong>Encore</strong><small>${nextIntervalPreview(card,'again')}</small></button><button class="rating-button hard" data-action="rate" data-rating="hard"><strong>Difficile</strong><small>${nextIntervalPreview(card,'hard')}</small></button><button class="rating-button good" data-action="rate" data-rating="good"><strong>Bien</strong><small>${nextIntervalPreview(card,'good')}</small></button><button class="rating-button easy" data-action="rate" data-rating="easy"><strong>Facile</strong><small>${nextIntervalPreview(card,'easy')}</small></button></div>`:`<button class="primary-button reveal-button" data-action="reveal">Afficher la réponse ↓</button>`}`);
}

function scopeCards(scopes, emptyMeansAll = true){
  if (scopes === 'all' || scopes == null) return allCards.filter(isCardEnabled);
  if (Array.isArray(scopes) && scopes.length === 0) return emptyMeansAll ? allCards.filter(isCardEnabled) : [];
  if(typeof scopes==='string'){
    if(scopes.startsWith('deck:')) return allCards.filter(card=>isCardEnabled(card)&&card.deckId===scopes.slice(5));
    if(scopes.startsWith('subject:')) return allCards.filter(card=>isCardEnabled(card)&&getDeck(card.deckId)?.subject===scopes.slice(8));
    return allCards.filter(isCardEnabled);
  }
  return allCards.filter(card=>{
    const deck=getDeck(card.deckId); if(!deck || !isCardEnabled(card)) return false;
    return scopes.some(scope=>scope.subject===(deck.subject || 'Sans matière') && (!scope.chapters?.length || scope.chapters.includes(deck.id)));
  });
}
function shuffleCards(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function cardAvailableInSession(card, now = Date.now()) { return isCardEnabled(card, now) && ((Number(card?.dueAt) || 0) <= now || reviewEarlyIds.has(card?.id)); }

function startSpacedSession(cardsOverride = null) {
  reviewStartedCardId = null; reviewStartedAt = 0;
  const available = cardsOverride ? shuffleCards(cardsOverride.filter(isCardEnabled)) : getDueCards();
  reviewOrder = available.map(card=>card.id);
  // Explicit DS-program sessions may review future-due cards once, without changing their stored due date.
  // getDueCards() is authoritative: a future normal dueAt can still be available through the DS overlay.
  reviewEarlyIds = new Set(available.filter(card => cardsOverride || (Number(card.dueAt) || 0) > Date.now()).map(card => card.id));
  activeReviewCardId = reviewOrder[0] || null;
  reviewSession = { reviewed: 0, total: available.length };
  reviewMode = 'spaced'; reviewSetup = false; reviewRevealed = false;
  renderReview();
  if (!available.length) showToast('Aucune carte à réviser pour le moment.');
}

function normalizeLegacyExam(oldPlan) {
  if (!oldPlan?.date) return [];
  let scopes=[];
  if(oldPlan.scope?.startsWith('subject:')) scopes=[{subject:oldPlan.scope.slice(8),chapters:[]}];
  else if(oldPlan.scope?.startsWith('deck:')) {
    const deck=getDeck(oldPlan.scope.slice(5));
    if(deck) scopes=[{subject:deck.subject,chapters:[deck.id]}];
  }
  return [{id:uid(),date:oldPlan.date,title:'Devoir surveillé',scopes,allSubjects:scopes.length===0}];
}

function renderWhiteReview(){
 const card=allCards.find(c=>c.id===whiteSession.currentId);
 if(card && whiteStartedCardId !== card.id) { whiteStartedCardId = card.id; whiteStartedAt = Date.now(); }
 if(!card){const missed=[...new Set(whiteSession.failed)];setMainHTML(`<div class="page-heading"><div><div class="eyebrow">RÉVISION BLANCHE</div><h1>Session terminée.</h1><p class="subtitle">Aucune échéance ni aucun coefficient n'a été modifié.</p></div></div><div class="form-card"><div class="stats-row"><strong>Réponses tentées</strong><span>${whiteSession.attempted}</span></div><div class="stats-row"><strong>Cartes ratées au moins une fois</strong><span>${missed.length}</span></div>${missed.map(id=>{const c=allCards.find(x=>x.id===id);return c?`<p class="inline-note">• ${esc(c.question)}</p>`:''}).join('')}</div><button class="primary-button" data-action="review-setup">Retour</button>`);return;}
 const deck=getDeck(card.deckId);setMainHTML(`<div class="page-heading"><div><div class="eyebrow">RÉVISION BLANCHE</div><h1>Sans pression.</h1><p class="subtitle">${whiteSession.queue.length} cartes restantes</p></div><button class="ghost-button" data-action="review-setup">Quitter</button></div><div class="card-stack"><article class="flashcard"><div class="card-meta"><span class="card-tag">${esc(deck?deck.subject+' · '+deck.chapter:'')}</span><span>Entraînement</span></div><div class="card-side-label">QUESTION</div>${cardSideHTML(card,'question')}${reviewRevealed?`<hr class="separator"><div class="card-side-label">RÉPONSE</div>${cardSideHTML(card,'answer')}`:''}</article></div>${reviewRevealed?`<div class="rating-grid white-rating"><button class="rating-button again" data-action="white-fail"><strong>Pas réussi</strong><small>Revient en bas</small></button><button class="rating-button good" data-action="white-pass"><strong>Réussi</strong><small>Carte validée</small></button></div>`:`<button class="primary-button reveal-button" data-action="reveal">Afficher la réponse ↓</button>`}`);
}

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

function fsrsRetrievability(stability, elapsedDays) {
  return FSRS.retrievability(stability, elapsedDays, schedulerSettings.weights);
}

function fsrsStatesForCard(card, now = Date.now()) {
  const memory = (Number(card.fsrsStability) > 0 && Number(card.fsrsDifficulty) > 0)
    ? { stability: Number(card.fsrsStability), difficulty: Number(card.fsrsDifficulty) }
    : null;
  return FSRS.nextStates(memory, schedulerElapsedDays(card.lastReviewedAt, now), schedulerSettings.desiredRetention, schedulerSettings.weights);
}

function cardFuzzFactor(card, forReschedule = false) {
  // The PRNG/seed formula mirrors rand 0.10.3 StdRng (ChaCha12) used by Anki.
  // FLASH stores a stable numeric surrogate because local card IDs are UUIDs.
  return ANKI_RNG.cardFuzzFactor(card, forReschedule);
}

function intervalLabel(days) {
  if (days < 1) {
    const minutes = Math.max(1, Math.round(days * 24 * 60));
    if (minutes < 60) return `${minutes} min`;
    return `${Math.round(minutes / 60)} h`;
  }
  if (days < 30) return `${Math.max(1, Math.round(days))} j`;
  if (days < 365) return `${Math.round(days / 30)} mois`;
  return `${(days / 365).toFixed(1).replace('.', ',')} an(s)`;
}

function formatFuzzRange(interval, minimum = 1) {
  const max = schedulerSettings.maximumInterval;
  const [low, high] = FSRS.constrainedFuzzBounds(interval, minimum, max);
  if (low === high) return intervalLabel(low);
  return `${intervalLabel(low)} – ${intervalLabel(high)}`;
}

function reviewIntervalsForStates(card, states, fuzzFactor) {
  const max = schedulerSettings.maximumInterval;
  const previous = Math.max(0, Math.round(Number(card.interval) || 0));
  const hardMin = Math.max(1, FSRS.minimumReviewFuzzInterval(states.hard.interval, previous, max));
  const hard = FSRS.applyFuzz(states.hard.interval, hardMin, max, fuzzFactor);
  const goodMin = Math.max(hard + 1, FSRS.minimumReviewFuzzInterval(states.good.interval, previous, max), 1);
  const good = FSRS.applyFuzz(states.good.interval, goodMin, max, fuzzFactor);
  const easyMin = Math.max(good + 1, FSRS.minimumReviewFuzzInterval(states.easy.interval, previous, max), 1);
  const easy = FSRS.applyFuzz(states.easy.interval, easyMin, max, fuzzFactor);
  return { hard, good, easy };
}

function graduationInterval(states, grade, fuzzFactor) {
  const max = schedulerSettings.maximumInterval;
  if (grade === 'good') return FSRS.applyFuzz(Math.max(1, states.good.interval), 1, max, fuzzFactor);
  // Anki ensures Easy is at least one day longer than the corresponding Good interval.
  const good = FSRS.applyFuzz(Math.max(1, states.good.interval), 1, max, fuzzFactor);
  return FSRS.applyFuzz(Math.max(1, Math.round(states.easy.interval)), good + 1, max, fuzzFactor);
}

function previewGraduationInterval(states, grade) {
  const max = schedulerSettings.maximumInterval;
  if (grade === 'good') return formatFuzzRange(states.good.interval, 1);
  const [, goodUpper] = FSRS.constrainedFuzzBounds(states.good.interval, 1, max);
  return formatFuzzRange(Math.max(1, Math.round(states.easy.interval)), goodUpper + 1);
}

function nextIntervalPreview(card, rating) {
  const state = schedulerStateOf(card);
  const remaining = Math.max(1, Number(card.learningRemaining) || (state === 'relearning' ? 1 : 2));
  if (state === 'new' || state === 'learning') {
    if (rating === 'again') return '1 min';
    if (rating === 'hard') return remaining > 1 ? '5 min 30' : '10 min';
    if (rating === 'good' && remaining > 1) return '10 min';
  } else if (state === 'relearning') {
    if (rating === 'again') return '10 min';
    if (rating === 'hard') return '15 min';
  } else if (rating === 'again') return '10 min';
  const states = fsrsStatesForCard(card);
  if (state === 'review') {
    const ranges = previewReviewIntervals(card, states);
    return ranges[rating];
  }
  return previewGraduationInterval(states, rating);
}

function previewReviewIntervals(card, states) {
  const max = schedulerSettings.maximumInterval;
  const previous = Math.max(0, Math.round(Number(card.interval) || 0));
  const hardMin = Math.max(1, FSRS.minimumReviewFuzzInterval(states.hard.interval, previous, max));
  const [hardLow, hardHigh] = FSRS.constrainedFuzzBounds(states.hard.interval, hardMin, max);
  const goodMin = Math.max(hardHigh + 1, FSRS.minimumReviewFuzzInterval(states.good.interval, previous, max), 1);
  const [goodLow, goodHigh] = FSRS.constrainedFuzzBounds(states.good.interval, goodMin, max);
  const easyMin = Math.max(goodHigh + 1, FSRS.minimumReviewFuzzInterval(states.easy.interval, previous, max), 1);
  const [easyLow, easyHigh] = FSRS.constrainedFuzzBounds(states.easy.interval, easyMin, max);
  return {
    hard: hardLow === hardHigh ? intervalLabel(hardLow) : `${intervalLabel(hardLow)} – ${intervalLabel(hardHigh)}`,
    good: goodLow === goodHigh ? intervalLabel(goodLow) : `${intervalLabel(goodLow)} – ${intervalLabel(goodHigh)}`,
    easy: easyLow === easyHigh ? intervalLabel(easyLow) : `${intervalLabel(easyLow)} – ${intervalLabel(easyHigh)}`
  };
}

function applyGraduation(card, grade, states, now, fuzzFactor) {
  const days = graduationInterval(states, grade, fuzzFactor);
  card.schedulerState = 'review';
  card.learningRemaining = 0;
  if (card.relearnReviewSnapshot) delete card.relearnReviewSnapshot;
  card.interval = days;
  card.fsrsScheduledDays = days;
  card.dueAt = schedulerDayStart(now) + days * DAY;
  card.repetitions = (Number(card.repetitions) || 0) + 1;
  return days;
}

function learningStepTransition(steps, remaining, rating) {
  const safeSteps = Array.isArray(steps) && steps.length ? steps : [600];
  const count = safeSteps.length;
  const rem = clamp(Math.floor(Number(remaining) || count), 1, count);
  const index = count - rem;
  const current = safeSteps[index] || safeSteps[0];
  const next = safeSteps[index + 1];
  if (rating === 'again') return { kind: 'step', delay: safeSteps[0], remaining: count };
  if (rating === 'hard') {
    // Anki: on the first step average the first two; with one step use 1.5x;
    // on later steps repeat the current step.
    const delay = count === 1 ? Math.round(current * 1.5) : (index === 0 && next != null ? Math.round((current + next) / 2) : current);
    return { kind: 'step', delay: Math.min(86400, delay), remaining: rem };
  }
  if (rating === 'good' && next != null) return { kind: 'step', delay: next, remaining: rem - 1 };
  return { kind: 'graduate', remaining: 0 };
}

function ankiLeechThresholdMet(lapses, threshold) {
  const count = Math.max(0, Math.trunc(Number(lapses) || 0));
  const limit = Math.max(0, Math.trunc(Number(threshold) || 0));
  if (!limit) return false;
  const half = Math.max(1, Math.ceil(limit / 2));
  return count >= limit && (count - limit) % half === 0;
}

function fsrsSchedulerAnswer(card, rating, now = Date.now()) {
  const stateBefore = schedulerStateOf(card);
  const learningSteps = schedulerSettings.learningSteps;
  const relearningSteps = schedulerSettings.relearningSteps;
  const stepListBefore = stateBefore === 'relearning' ? relearningSteps : learningSteps;
  const remainingBefore = Number(card.learningRemaining) > 0
    ? clamp(Math.floor(Number(card.learningRemaining)), 1, stepListBefore.length)
    : stepListBefore.length;
  const memoryBefore = {
    stability: Number(card.fsrsStability) || 0,
    difficulty: Number(card.fsrsDifficulty) || 0
  };
  const lastReviewedBefore = Number(card.lastReviewedAt) || 0;
  const elapsedDays = schedulerElapsedDays(lastReviewedBefore, now);
  const states = fsrsStatesForCard(card, now);
  const selected = states[rating];
  if (!selected) throw new Error('Réponse de révision inconnue.');
  const fuzzFactor = cardFuzzFactor(card);
  const previousDueAt = Number(card.dueAt) || 0;
  const previousInterval = Number(card.interval) || 0;
  const responseMs = Math.max(0, now - (reviewStartedAt || now));

  // FSRS memory is updated for every answer; the short-step queue is a separate state machine.
  card.fsrsStability = selected.stability;
  card.fsrsDifficulty = selected.difficulty;
  card.memoryModel = FSRS.VERSION;
  card.schedulerVersion = FSRS.VERSION;
  card.lastReviewedAt = now;
  card.totalReviews = (Number(card.totalReviews) || 0) + 1;

  let dueAt;
  let interval = previousInterval;
  const activeSteps = stateBefore === 'relearning' ? relearningSteps : learningSteps;
  const enterStep = (delaySeconds, remaining, state) => {
    card.schedulerState = state;
    card.learningRemaining = remaining;
    dueAt = now + delaySeconds * 1000;
    card.repetitions = 0;
  };

  if (stateBefore === 'review') {
    if (rating === 'again') {
      card.relearnReviewSnapshot = {
        interval: previousInterval,
        scheduledDays: Number(card.fsrsScheduledDays) || previousInterval,
        easeFactor: Number(card.easeFactor) || 2.5,
        repetitions: Number(card.repetitions) || 0,
        lapses: Number(card.lapses) || 0,
        dueAt: previousDueAt,
        reviewedAt: lastReviewedBefore,
        memory: memoryBefore
      };
      card.easeFactor = Math.max(1.3, (Number(card.easeFactor) || 2.5) - 0.2);
      card.lapses = (Number(card.lapses) || 0) + 1;
      if (ankiLeechThresholdMet(card.lapses, schedulerSettings.leechThreshold)) {
        card.leeched = true;
        const tags = Array.isArray(card.tags) ? card.tags.slice() : [];
        if (!tags.some(tag => String(tag).toLocaleLowerCase('fr') === 'leech')) tags.push('leech');
        card.tags = tags;
        if (schedulerSettings.leechAction === 'suspend') {
          card.suspended = true;
          card.queueState = ANKI_QUEUE.STATUS.SUSPENDED;
        }
      }
      card.schedulerState = 'relearning';
      card.learningRemaining = relearningSteps.length;
      // Anki applies the short relearning step first and defers interval fuzz until graduation.
      interval = Math.max(1, Math.round(states.again.interval));
      card.fsrsScheduledDays = interval;
      dueAt = now + relearningSteps[0] * 1000;
      card.repetitions = 0;
    } else {
      if (rating === 'hard') card.easeFactor = Math.max(1.3, (Number(card.easeFactor) || 2.5) - 0.15);
      else if (rating === 'easy') card.easeFactor = (Number(card.easeFactor) || 2.5) + 0.15;
      const intervals = reviewIntervalsForStates(card, states, fuzzFactor);
      interval = intervals[rating];
      card.schedulerState = 'review';
      card.learningRemaining = 0;
      card.repetitions = (Number(card.repetitions) || 0) + 1;
      card.fsrsScheduledDays = interval;
      dueAt = schedulerDayStart(now) + interval * DAY;
    }
  } else if (stateBefore === 'relearning' || stateBefore === 'learning' || stateBefore === 'new') {
    const queueState = stateBefore === 'relearning' ? 'relearning' : 'learning';
    const transition = learningStepTransition(activeSteps, remainingBefore, rating);
    if (transition.kind === 'step') {
      enterStep(transition.delay, transition.remaining, queueState);
      if (rating === 'again' && stateBefore === 'relearning') {
        interval = Math.max(1, Math.round(states.again.interval));
        card.fsrsScheduledDays = interval;
      }
    } else {
      interval = applyGraduation(card, rating, states, now, fuzzFactor);
      dueAt = card.dueAt;
      if (stateBefore === 'relearning') delete card.relearnReviewSnapshot;
    }
  } else {
    throw new Error(`État de planification non pris en charge : ${stateBefore}`);
  }

  card.interval = interval;
  card.dueAt = dueAt;
  return {
    stateBefore, stateAfter: card.schedulerState, remainingBefore, lastReviewedBefore,
    remainingAfter: Number(card.learningRemaining) || 0, elapsedDays,
    memoryBefore, memoryAfter: { stability: card.fsrsStability, difficulty: card.fsrsDifficulty },
    retrievabilityBefore: selected.retrievability,
    responseMs, dueBefore: previousDueAt, dueAfter: dueAt,
    intervalBefore: previousInterval, intervalAfter: interval,
    fuzzFactor, fsrsStates: states
  };
}

async function rateCurrentCard(rating) {
  if (ratingInProgress) return;
  const card = allCards.find(item => item.id === activeReviewCardId);
  if (!card || !reviewOrder.includes(card.id)) return;
  ratingInProgress = true;
  const now = Date.now();
  const cardBeforeAnswer = { ...card };
  const updatedCard = { ...card };
  const event = fsrsSchedulerAnswer(updatedCard, rating, now);
  const siblingUpdates = ANKI_QUEUE.autoBurySiblings(cardBeforeAnswer, allCards, schedulerSettings, now, schedulerNextDayStart(now));
  const log = {
    id: uid(), c: card.id, t: now, k: 's',
    g: ({ again: 1, hard: 2, good: 3, easy: 4 })[rating],
    e: event.elapsedDays, ms: event.responseMs,
    late: event.dueBefore ? Number(Math.max(0, (now - event.dueBefore) / DAY).toFixed(5)) : 0,
    iv0: event.intervalBefore, du0: event.dueBefore,
    s0: Number(event.memoryBefore.stability.toFixed(7)), d0: Number(event.memoryBefore.difficulty.toFixed(7)),
    s1: Number(event.memoryAfter.stability.toFixed(7)), d1: Number(event.memoryAfter.difficulty.toFixed(7)),
    r: event.retrievabilityBefore == null ? null : Number(event.retrievabilityBefore.toFixed(7)),
    du1: event.dueAfter, iv1: event.intervalAfter,
    st0: event.stateBefore, st1: event.stateAfter,
    lr0: event.lastReviewedBefore,
    step0: event.remainingBefore, step1: event.remainingAfter,
    fz: Number(event.fuzzFactor.toFixed(8)),
    dr: schedulerSettings.desiredRetention,
    m: FSRS.VERSION
  };
  try { await saveReviewAtomically(updatedCard, log, siblingUpdates); } catch (error) { ratingInProgress = false; throw error; }
  const cardIndex = allCards.findIndex(item => item.id === updatedCard.id);
  if (cardIndex >= 0) allCards[cardIndex] = updatedCard;
  for (const sibling of siblingUpdates) { const index = allCards.findIndex(item => item.id === sibling.id); if (index >= 0) allCards[index] = sibling; }
  const buriedIds = new Set(siblingUpdates.map(item => item.id));
  if (buriedIds.size) reviewOrder = reviewOrder.filter(id => !buriedIds.has(id));
  reviewLogCount += 1;
  reviewEarlyIds.delete(card.id);
  reviewOrder = reviewOrder.filter(id => id !== card.id);
  if ((event.stateAfter === 'learning' || event.stateAfter === 'relearning') && isCardEnabled(updatedCard, now)) {
    reviewOrder.push(card.id);
    reviewSession.total += 1;
  }
  reviewStartedCardId = null; reviewStartedAt = 0;
  reviewSession.reviewed += 1;
  activeReviewCardId = reviewOrder[0] || null;
  try { await refreshData({ refreshLogs: false }); } catch (error) { console.warn('La révision est enregistrée, mais le rafraîchissement local a échoué :', error); }
  finally { ratingInProgress = false; }
  reviewRevealed = false;
  renderReview();
  if (event.stateAfter === 'learning' || event.stateAfter === 'relearning') {
    showToast(`Étape ${intervalLabel((event.dueAfter - now) / DAY)} · la carte reviendra lorsqu'elle sera échue.`);
  } else {
    showToast(`Prochaine révision : ${dateLabel(updatedCard.dueAt)}.`);
  }
}

function renderLibrary(){
 if(selectedDeckId){renderDeckDetail(selectedDeckId);return;}
 const q=libraryQuery.trim().toLocaleLowerCase('fr');
 const decks=allDecks.filter(d=>!q||[d.subject,d.chapter].some(x=>String(x).toLocaleLowerCase('fr').includes(q))||allCards.some(c=>c.deckId===d.id&&(`${c.question} ${c.answer}`).toLocaleLowerCase('fr').includes(q)));
 const dueIds=new Set(getDueCards().map(card=>card.id));
 const subjects=[...new Set(decks.map(d=>d.subject||'Sans matière'))].sort((a,b)=>a.localeCompare(b,'fr'));let html='';
 for(const subject of subjects){const rows=decks.filter(d=>(d.subject||'Sans matière')===subject);const expanded=expandedSubjects.has(subject)||!!q;
 html+=`<div class="subject-row"><button class="subject-folder" data-action="toggle-subject" data-subject="${esc(subject)}"><span class="folder-glyph">▰</span><span><strong>${esc(subject)}</strong><small>${rows.reduce((n,d)=>n+allCards.filter(c=>c.deckId===d.id).length,0)} cartes · ${rows.length} chapitres</small></span><b>${expanded?'−':'+'}</b></button><button class="mini-button subject-delete" data-action="delete-subject" data-subject="${esc(subject)}" aria-label="Supprimer la matière ${esc(subject)}" title="Supprimer toute cette matière">×</button></div>`;
 if(expanded)for(const d of rows){const cards=allCards.filter(c=>c.deckId===d.id);const due=cards.filter(c=>dueIds.has(c.id)).length;const off=d.suspended===true;html+=`<div class="chapter-line ${off?'is-suspended':''}"><button class="chapter-folder" data-action="open-deck" data-id="${esc(d.id)}"><span class="chapter-glyph">▤</span><span><strong>${esc(d.chapter)}</strong><small>${cards.length} cartes · ${off?'chapitre désactivé':`${due} à réviser`}</small></span><span>›</span></button><button class="mini-button suspend-toggle" data-action="toggle-deck-suspension" data-id="${esc(d.id)}" aria-label="${off?'Réactiver':'Désactiver'} ce chapitre" title="${off?'Réactiver':'Désactiver'} temporairement">${off?'▶':'Ⅱ'}</button></div>`;}
 }
 const buriedCount = allCards.filter(card => ANKI_QUEUE.isBuried(card)).length;
 setMainHTML(`<div class="page-heading"><div><div class="eyebrow">TON ORGANISATION</div><h1>Bibliothèque.</h1><p class="subtitle">Matières → chapitres → flashcards.</p></div><button class="primary-button" data-view="create">＋ Ajouter</button></div>${buriedCount ? `<div class="inline-toolbar"><span>${buriedCount} carte(s) enterrée(s) jusqu’au prochain jour de révision</span><button class="text-action" data-action="unbury-all">Tout déterrer</button></div>` : ''}<div class="search-row"><input class="search-input" id="library-search" type="search" placeholder="Rechercher…" value="${esc(libraryQuery)}"></div>${html||`<div class="empty-state"><h3>Ta bibliothèque est vide.</h3><p>Ajoute des cartes manuellement ou importe plusieurs chapitres avec l'IA.</p><button class="primary-button" data-view="create">Créer des cartes</button></div>`}`);
 const input=document.getElementById('library-search');input?.addEventListener('input',e=>{libraryQuery=e.target.value;const pos=e.target.selectionStart;renderLibrary();const n=document.getElementById('library-search');n.focus();n.setSelectionRange(pos,pos);});
}

function renderDeckDetail(deckId) {
  const deck = getDeck(deckId);
  if (!deck) { selectedDeckId = null; renderLibrary(); return; }
  const now = Date.now();
  const cards = allCards.filter((card) => card.deckId === deckId);
  const dueCount = getDueCards(now).filter((card) => card.deckId === deckId).length;
  const buried = cards.filter(card => ANKI_QUEUE.isBuried(card, now));
  setMainHTML(`<div class="page-heading"><div><div class="eyebrow">${esc(deck.subject)}</div><h1>${esc(deck.chapter)}</h1><p class="subtitle">${cards.length} flashcard(s) · ${dueCount} disponible(s) maintenant.</p></div><button class="ghost-button" data-action="back-library">← Retour</button></div>
    <div class="form-actions chapter-actions" style="margin-bottom:18px"><button class="primary-button" data-action="add-to-deck" data-id="${esc(deckId)}">＋ Ajouter une carte</button><button class="secondary-button" data-action="toggle-deck-suspension" data-id="${esc(deckId)}">${deck.suspended===true?'Réactiver le chapitre':'Désactiver temporairement le chapitre'}</button><button class="secondary-button" data-action="review-deck" data-id="${esc(deckId)}" ${dueCount ? '' : 'disabled'}>${dueCount ? `Réviser les ${dueCount} carte(s) disponibles` : 'Aucune carte disponible'}</button>${buried.length ? `<button class="secondary-button" data-action="unbury-deck" data-id="${esc(deckId)}">Déterrer ${buried.length} carte(s)</button>` : ''}<button class="danger-button" data-action="delete-deck" data-id="${esc(deckId)}">Supprimer ce chapitre</button></div>
    ${cards.length ? cards.map((card) => {
      const status = card.suspended === true || card.queueState === ANKI_QUEUE.STATUS.SUSPENDED ? 'Suspendue' : ANKI_QUEUE.isBuried(card, now) ? (card.queueState === ANKI_QUEUE.STATUS.USER_BURIED ? 'Enterrée manuellement · jusqu’à demain' : 'Enterrée automatiquement · jusqu’à demain') : `${card.repetitions || 0} révision(s) · prochaine : ${dateLabel(card.dueAt)}`;
      const isBuried = ANKI_QUEUE.isBuried(card, now);
      const isSuspended = card.suspended === true || card.queueState === ANKI_QUEUE.STATUS.SUSPENDED;
      return `<div class="library-deck ${isSuspended || isBuried ? 'is-suspended' : ''}"><div class="library-deck-top"><div class="deck-info"><strong>${esc(card.question.slice(0, 105))}${card.question.length > 105 ? '…' : ''}</strong><small>${esc(status)}${card.leeched ? ' · Leech' : ''}${card.siblingGroupId ? ` · Groupe : ${esc(card.siblingGroupId)}` : ''}</small></div><div class="mini-actions"><button class="mini-button" title="${isSuspended?'Réactiver':'Suspendre'}" aria-label="${isSuspended?'Réactiver':'Suspendre'} la carte" data-action="toggle-card-suspension" data-id="${esc(card.id)}">${isSuspended?'▶':'Ⅱ'}</button>${!isSuspended ? `<button class="mini-button" title="${isBuried?'Déterrer':'Enterrer jusqu’à demain'}" aria-label="${isBuried?'Déterrer':'Enterrer jusqu’à demain'}" data-action="${isBuried?'unbury-card':'bury-card'}" data-id="${esc(card.id)}">${isBuried?'↥':'↓'}</button>` : ''}<button class="mini-button" title="Modifier" aria-label="Modifier la carte" data-action="edit-card" data-id="${esc(card.id)}">✎</button><button class="mini-button" title="Supprimer" aria-label="Supprimer la carte" data-action="delete-card" data-id="${esc(card.id)}">×</button></div></div></div>`;
    }).join('') : `<div class="empty-state"><div class="empty-icon">＋</div><h3>Ce chapitre est vide.</h3><p>Ajoute ta première question et sa réponse.</p></div>`}`);
}

function renderCreate() {
  const edit = editingCardId ? allCards.find((card) => card.id === editingCardId) : null;
  const deck = edit ? getDeck(edit.deckId) : null;
  const selectedDeck = allDecks.find((item) => item.id === selectedDeckId) || null;
  const modeButtons = `<div class="segmented"><button type="button" class="${createMode === 'manual' ? 'active' : ''}" data-action="create-mode" data-mode="manual">Manuel</button><button type="button" class="${createMode === 'bulk' ? 'active' : ''}" data-action="create-mode" data-mode="bulk">Import texte / IA</button></div>`;
  setMainHTML(`<div class="page-heading"><div><div class="eyebrow">CONSTRUIRE SA MÉMOIRE</div><h1>${edit ? 'Modifier une carte.' : 'Créer des cartes.'}</h1><p class="subtitle">Une bonne flashcard teste une seule idée à la fois.</p></div></div>
    ${edit ? '' : modeButtons}
    ${createMode === 'manual' || edit ? renderManualForm(edit, deck, selectedDeck) : renderBulkForm(selectedDeck)}
  `);
  bindCreateForm();
}


function renderManualForm(edit, editDeck, selectedDeck) {
  const subject = editDeck?.subject || createBatch.subject || selectedDeck?.subject || '';
  const chapter = editDeck?.chapter || createBatch.chapter || selectedDeck?.chapter || '';
  const formActions = edit
    ? `<div class="form-actions"><button class="primary-button" type="submit">Enregistrer les modifications</button><button class="secondary-button" type="button" data-action="cancel-edit">Annuler</button></div>`
    : `<div class="batch-status">${createBatch.count ? `${createBatch.count} carte(s) enregistrée(s) dans cette session.` : 'Ajoute autant de cartes que nécessaire.'}</div><div class="form-actions"><button class="primary-button" type="submit">Enregistrer et ajouter la suivante</button><button class="secondary-button" type="button" data-action="finish-create">Terminer</button></div>`;
  return `<form id="manual-card-form" class="form-card">
    <div class="form-grid">
      <div class="field"><label for="subject">Matière</label><input id="subject" name="subject" required maxlength="60" placeholder="Ex. : Physique-chimie" value="${esc(subject)}"></div>
      <div class="field"><label for="chapter">Chapitre</label><input id="chapter" name="chapter" required maxlength="80" placeholder="Ex. : Les ondes" value="${esc(chapter)}"></div>
    </div>
    <hr class="separator">
    <div class="field"><label for="question">Question</label><textarea id="question" name="question" required placeholder="Écris une question précise…">${esc(edit?.question || '')}</textarea><small class="math-entry-help">Formules : LaTeX standard entre \\( ... \\) ou \\[ ... \\]. Tu peux aussi coller directement des caractères Unicode.</small></div>
    <div class="field"><label for="question-media">Médias de la question</label><input class="file-input" id="question-media" name="questionMedia" type="file" accept="image/*,audio/*,video/*" multiple><small>Photos, sons ou vidéos depuis ton iPhone. 60 Mo maximum par fichier.</small></div>
    <div class="field"><label for="question-links">Liens de la question (facultatif)</label><input id="question-links" name="questionLinks" placeholder="https://… (un lien par ligne)" value="${esc((edit?.questionLinks || []).join('\n'))}"></div>
    <hr class="separator">
    <div class="field"><label for="answer">Réponse</label><textarea id="answer" name="answer" required placeholder="Écris la réponse à mémoriser…">${esc(edit?.answer || '')}</textarea><small class="math-entry-help">Formules : LaTeX standard entre \\( ... \\) ou \\[ ... \\]. Tu peux aussi coller directement des caractères Unicode.</small></div>
    <div class="field"><label for="answer-media">Médias de la réponse</label><input class="file-input" id="answer-media" name="answerMedia" type="file" accept="image/*,audio/*,video/*" multiple><small>Tu peux joindre plusieurs fichiers.</small></div>
    <div class="field"><label for="answer-links">Liens de la réponse (facultatif)</label><input id="answer-links" name="answerLinks" placeholder="https://… (un lien par ligne)" value="${esc((edit?.answerLinks || []).join('\n'))}"></div>
    <div class="field"><label for="tags">Tags (facultatif)</label><input id="tags" name="tags" placeholder="Définition ; formule ; dates" value="${esc((edit?.tags || []).join('; '))}"></div>
    <div class="field"><label for="sibling-group">Groupe de cartes sœurs (facultatif)</label><input id="sibling-group" name="siblingGroupId" maxlength="80" placeholder="Ex. : chapitre-ondes-formules" value="${esc(edit?.siblingGroupId || '')}"><small>Utilise exactement le même identifiant pour des cartes issues d’une même notion. Cela permet à FLASH d’enterrer automatiquement les cartes sœurs, comme Anki.</small></div>
    ${formActions}
    ${edit ? '<p class="inline-note" style="margin-top:12px">Les fichiers déjà attachés sont conservés. Les nouveaux fichiers seront ajoutés aux existants.</p>' : ''}
  </form>
  ${edit ? '' : `<div class="section"><div class="format-box"><strong style="font-size:11px">Créer automatiquement avec l'IA</strong><p class="inline-note" style="margin:7px 0 0">Colle un lot de flashcards générées à partir de ton cours, sans les saisir une par une.</p><button class="section-link" style="padding:9px 0 0" data-action="create-mode" data-mode="bulk">Utiliser l'import texte →</button></div></div>`}`;
}

function renderBulkForm(selectedDeck) {
  const subject = selectedDeck?.subject || createBatch.subject || '';
  const chapter = selectedDeck?.chapter || createBatch.chapter || '';
  const example = `#FLASHCARDS\n#SUBJECT: Physique-chimie\n#CHAPTER: Les ondes\n##CARD\nQ: Qu'est-ce qu'une onde mécanique ?\nA: La propagation d'une perturbation dans un milieu matériel, sans transport global de matière.\nTAGS: définition; cours\n##CARD\nQ: ...\nA: ...`;
  const prefill = subject || chapter ? `#FLASHCARDS\n#SUBJECT: ${subject || 'Matière'}\n#CHAPTER: ${chapter || 'Chapitre'}\n\n` : '';
  return `<form id="bulk-card-form" class="form-card">
    <div class="field"><label for="bulk-text">Flashcards au format FLASH V9 (import V6 compatible)</label><textarea class="large" id="bulk-text" name="bulkText" required placeholder="${esc(example)}">${esc(prefill)}</textarea><small>Colle ici la sortie de ton IA. Les champs Q et A peuvent contenir plusieurs lignes.</small></div>
    <div class="format-box"><div style="display:flex;align-items:center;justify-content:space-between;gap:9px"><strong style="font-size:11px">Format standard FLASH V9</strong><button class="section-link" type="button" data-action="copy-format">Copier le prompt IA</button></div><pre>#FLASHCARDS
#SUBJECT: Matière
#CHAPTER: Chapitre
##CARD
Q: Question
A: Réponse
TAGS: tag1; tag2
GROUP: identifiant-de-note (facultatif)
##CARD
Q: Autre question
A: Autre réponse</pre></div>
    <div class="notice"><span>ⓘ</span><span>La matière et le chapitre suffisent : toutes les cartes correspondantes sont regroupées automatiquement. Les médias se joignent ensuite depuis l'éditeur manuel.</span></div>
    <div class="form-actions"><button class="primary-button" type="submit">Importer les flashcards</button><button class="secondary-button" type="button" data-action="show-manual">Créer manuellement</button></div>
  </form>
  <section class="section"><div class="section-head"><h2>Comment utiliser l'IA ?</h2></div><div class="form-card"><p class="inline-note">1. Copie le prompt FLASH V9.0 avec le bouton ci-dessus.</p><p class="inline-note">2. Colle-le dans ChatGPT, puis ajoute ton cours à la fin.</p><p class="inline-note">3. Demande à l'IA de respecter exactement le format.</p><p class="inline-note" style="margin-bottom:0">4. Copie le résultat complet et colle-le ici.</p></div></section>`;
}

function parseFlashText(text){
 const lines=String(text||'').replace(/\r/g,'').split('\n');const cards=[];let subject='',chapter='',cur=null,field=null;
 const push=()=>{if(cur&&cur.question.trim()&&cur.answer.trim())cards.push({...cur,subject:cur.subject||subject||'Matière à classer',chapter:cur.chapter||chapter||'Chapitre à classer'});cur=null;field=null;};
 for(const raw of lines){const line=raw.trimEnd(),t=line.trim();if(!t){if(cur&&field)cur[field]+='\n';continue;}let m;
 if((m=t.match(/^#SUBJECT\s*:\s*(.*)$/i))){push();subject=m[1].trim();continue;}
 if((m=t.match(/^#CHAPTER\s*:\s*(.*)$/i))){push();chapter=m[1].trim();continue;}
 if(/^##CARD$/i.test(t)){push();cur={question:'',answer:'',tags:[],group:'',subject,chapter};continue;}
 if(!cur){if((m=t.match(/^Q\s*:\s*(.*)$/i))){cur={question:m[1],answer:'',tags:[],subject,chapter};field='question';}continue;}
 if((m=t.match(/^Q\s*:\s*(.*)$/i))){cur.question=m[1];field='question';continue;}
 if((m=t.match(/^A\s*:\s*(.*)$/i))){cur.answer=m[1];field='answer';continue;}
 if((m=t.match(/^TAGS?\s*:\s*(.*)$/i))){cur.tags=m[1].split(/[;,]/).map(x=>x.trim()).filter(Boolean);field=null;continue;}
 if((m=t.match(/^GROUP\s*:\s*(.*)$/i))){cur.group=m[1].trim().slice(0,80);field=null;continue;}
 if(field)cur[field]+=(cur[field]?'\n':'')+line;
 }push();return {cards};
}

async function findOrCreateDeck(subject, chapter) {
  const cleanSubject = subject.trim() || 'Sans matière';
  const cleanChapter = chapter.trim() || 'Sans chapitre';
  const same = (left, right) => String(left || '').trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('fr') === String(right || '').trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('fr');
  let deck = allDecks.find((item) => same(item.subject, cleanSubject) && same(item.chapter, cleanChapter));
  if (!deck) {
    deck = { id: uid(), subject: cleanSubject, chapter: cleanChapter, createdAt: Date.now() };
    await dbPut('decks', deck);
    allDecks.push(deck);
  }
  return deck;
}

function parseTags(text) { return String(text || '').split(/[;,]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 20); }

async function filesFromInput(input) {
  const files = Array.from(input?.files || []);
  const output = [];
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} dépasse la limite de 60 Mo.`);
    output.push({ id: uid(), name: file.name, type: file.type || 'application/octet-stream', size: file.size, blob: file.slice(0, file.size, file.type) });
  }
  return output;
}

function bindCreateForm() {
  const manualForm = document.getElementById('manual-card-form');
  if (manualForm) manualForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(manualForm);
    const question = String(form.get('question') || '').trim();
    const answer = String(form.get('answer') || '').trim();
    const subject = String(form.get('subject') || '').trim();
    const chapter = String(form.get('chapter') || '').trim();
    if (!subject || !chapter) return showToast('La matière et le chapitre sont obligatoires.');
    if (!question || !answer) return showToast('La question et la réponse sont obligatoires.');
    try {
      const deck = await findOrCreateDeck(subject, chapter);
      const previous = editingCardId ? allCards.find((card) => card.id === editingCardId) : null;
      const newQuestionMedia = await filesFromInput(manualForm.elements.questionMedia);
      const newAnswerMedia = await filesFromInput(manualForm.elements.answerMedia);
      const cardId = previous?.id || uid();
      const card = {
        ...(previous || {}),
        id: cardId, fsrsCardId: previous?.fsrsCardId || ANKI_RNG.stableCardId(cardId).toString(), deckId: deck.id, question, answer,
        questionMedia: [...(previous?.questionMedia || []), ...newQuestionMedia],
        answerMedia: [...(previous?.answerMedia || []), ...newAnswerMedia],
        questionLinks: linkArray(form.get('questionLinks')),
        answerLinks: linkArray(form.get('answerLinks')),
        tags: parseTags(form.get('tags')),
        siblingGroupId: String(form.get('siblingGroupId') || '').trim().slice(0, 80) || null,
        createdAt: previous?.createdAt || Date.now(),
        dueAt: previous?.dueAt ?? Date.now(), interval: previous?.interval || 0,
        easeFactor: previous?.easeFactor || 2.5, repetitions: previous?.repetitions || 0,
        lapses: previous?.lapses || 0, totalReviews: previous?.totalReviews || 0,
        lastReviewedAt: previous?.lastReviewedAt || null,
        schedulerState: previous?.schedulerState || 'new', learningRemaining: previous?.learningRemaining || 0,
        schedulerVersion: previous?.schedulerVersion || FSRS.VERSION
      };
      await dbPut('cards', card);
      // Read-after-write verification: only report success once IndexedDB returns this card.
      const saved = await dbGet('cards', card.id);
      if (!saved || saved.question !== question || saved.answer !== answer || saved.deckId !== deck.id) {
        throw new Error('La carte n’a pas pu être vérifiée dans le stockage local de cet iPhone.');
      }
      await refreshData();
      selectedDeckId = deck.id;
      if (previous) {
        const returnDeckId = editReturnDeckId || previous.deckId || deck.id;
        editingCardId = null; editReturnDeckId = null;
        selectedDeckId = returnDeckId; view = 'library';
        renderDeckDetail(returnDeckId);
        showToast('Modifications enregistrées sur cet iPhone.');
      } else {
        createBatch = { count: createBatch.count + 1, subject, chapter, deckId: deck.id };
        renderCreate();
        showToast(`Carte enregistrée sur cet iPhone · ${createBatch.count} dans cette session.`);
      }
    } catch (error) { showToast(error.message || 'Erreur pendant l’enregistrement.'); }
  });

  const bulkForm = document.getElementById('bulk-card-form');
  if (bulkForm) bulkForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const parsed = parseFlashText(new FormData(bulkForm).get('bulkText'));
    if (!parsed.cards.length) return showToast('Aucune carte valide trouvée. Vérifie le format FLASH V9.');
    try {
      const decks = new Map();
      for (const item of parsed.cards) {
        const key = `${item.subject}\\u0000${item.chapter}`;
        let deck = decks.get(key);
        if (!deck) { deck = await findOrCreateDeck(item.subject, item.chapter); decks.set(key, deck); }
        const cardId = uid();
        await dbPut('cards', { id: cardId, fsrsCardId: ANKI_RNG.stableCardId(cardId).toString(), deckId: deck.id, question: item.question.trim(), answer: item.answer.trim(),
          questionMedia: [], answerMedia: [], questionLinks: [], answerLinks: [], tags: item.tags, siblingGroupId: item.group || null,
          createdAt: Date.now(), dueAt: Date.now(), interval: 0, easeFactor: 2.5, repetitions: 0,
          lapses: 0, totalReviews: 0, lastReviewedAt: null, schedulerState: 'new', learningRemaining: 0, schedulerVersion: FSRS.VERSION });
      }
      await refreshData(); selectedDeckId = null; view = 'library'; renderLibrary();
      showToast(`${parsed.cards.length} cartes importées dans ${decks.size} chapitres.`);
    } catch (error) { showToast(error.message || 'Impossible d’importer ce texte.'); }
  });
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 octet';
  const units = ['octets', 'Ko', 'Mo', 'Go'];
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

async function verifyLocalDatabase() {
  const key = '__flash_local_storage_test__';
  const value = { key, value: `ok-${Date.now()}` };
  await dbPut('settings', value);
  const readBack = await dbGet('settings', key);
  await dbDelete('settings', key);
  return Boolean(readBack && readBack.value === value.value);
}

async function runFsrsOptimization() {
  if (optimizerBusy) return;
  const allLogs = await dbGetAll('reviewLogs');
  const logs = optimizerReviewLogs(allLogs);
  const stats = FSRS_OPTIMIZER.summarize(logs);
  if (!stats.canOptimize) {
    showToast('Aucun historique FSRS exploitable. Réalise quelques révisions espacées avant de lancer l’optimisation.');
    return;
  }
  if (!('Worker' in window)) {
    showToast('Les Web Workers ne sont pas disponibles dans ce navigateur. Aucun paramètre n’a été modifié.');
    return;
  }
  optimizerBusy = true;
  const button = main.querySelector('[data-action="optimize-fsrs"]');
  if (button) { button.disabled = true; button.textContent = 'Optimisation…'; }
  const progress = document.getElementById('optimizer-progress');
  const status = document.getElementById('optimizer-status');
  if (status) status.textContent = `Analyse de ${stats.trainingObservations} observations sur ${stats.uniqueCards} cartes…`;
  if (progress) { progress.hidden = false; progress.value = 0; }
  try {
    const worker = new Worker('./optimizer-worker.js?v=8.0.0');
    optimizerWorker = worker;
    const result = await new Promise((resolve, reject) => {
      worker.onmessage = event => {
        if (event.data?.type === 'progress') {
          const p = event.data.progress || {};
          if (progress) progress.value = Math.max(0, Math.min(1, Number(p.progress) || 0));
          if (status) status.textContent = `Optimisation ${p.epoch || 0}/${p.epochs || 5}…`;
        } else if (event.data?.type === 'done') resolve(event.data.result);
        else if (event.data?.type === 'error') reject(new Error(event.data.message || 'Échec du calcul.'));
      };
      worker.onerror = event => reject(new Error(event.message || 'Le worker FSRS a échoué.'));
      worker.postMessage({ reviewLogs: logs, numRelearningSteps: schedulerSettings.relearningSteps.length });
    });
    if (!result || !['full', 'initial-stability-only'].includes(result.status) || !Array.isArray(result.weights) || result.weights.length !== 21 || !result.weights.every(Number.isFinite)) {
      if (status) status.textContent = result?.detail || 'Aucun paramètre utilisable n’a été calculé. Les anciens paramètres sont conservés.';
      showToast(result?.detail || 'Optimisation annulée : paramètres non valides.');
      return;
    }
    schedulerSettings = normalizeSchedulerSettings({ ...schedulerSettings, weights: result.weights, optimizerMeta: {
      status: result.status, optimizedAt: new Date().toISOString(), observations: result.observations,
      initializationObservations: result.initializationObservations, cards: stats.uniqueCards,
      lossBefore: result.lossBefore ?? null, lossAfter: result.lossAfter ?? null,
      ignoreBefore: schedulerSettings.optimizerIgnoreBefore || null, implementation: 'FLASH-JS-FSRS-RS-6.6.2-adaptation'
    }});
    await dbPut('settings', { key: 'schedulerConfig', value: schedulerSettings });
    if (status) status.textContent = `${result.detail} Les échéances existantes n’ont pas été déplacées.`;
    showToast(result.status === 'full' ? 'Paramètres FSRS personnalisés enregistrés.' : 'Stabilités initiales personnalisées enregistrées.');
  } catch (error) {
    console.error('Optimiseur FSRS :', error);
    if (status) status.textContent = `${error.message} Les paramètres précédents sont conservés.`;
    showToast('Optimisation échouée : aucun paramètre remplacé.');
  } finally {
    optimizerWorker?.terminate(); optimizerWorker = null; optimizerBusy = false;
    if (view === 'settings') await renderSettings();
  }
}

async function renderSettings() {
  const total = allCards.length;
  const optimizerLogs = optimizerReviewLogs(await dbGetAll('reviewLogs'));
  const optimizerStats = FSRS_OPTIMIZER.summarize(optimizerLogs);
  const optimizerMeta = schedulerSettings.optimizerMeta;
  const optimizerLabel = optimizerMeta?.status === 'full' ? 'Personnalisation complète (21 poids)' : optimizerMeta?.status === 'initial-stability-only' ? 'Stabilités initiales personnalisées' : 'Poids génériques FSRS-6';
  const due = getDueCards().length;
  const totalReviews = allCards.reduce((sum, card) => sum + (card.totalReviews || 0), 0);
  const mastered = allCards.filter((card) => (card.interval || 0) >= 21 && (card.repetitions || 0) >= 4).length;
  const learning = allCards.filter((card) => ['learning', 'relearning'].includes(schedulerStateOf(card))).length;
  const newCards = allCards.filter((card) => schedulerStateOf(card) === 'new').length;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const reviewedToday = allCards.filter((card) => (card.lastReviewedAt || 0) >= todayStart.getTime()).length;
  const media = allCards.flatMap((card) => [...(card.questionMedia || []), ...(card.answerMedia || [])]);
  const mediaBytes = media.reduce((sum, file) => sum + (Number(file.size) || Number(file.blob?.size) || 0), 0);
  let dbCheck = false;
  let persistedText = 'Non indiqué par ce navigateur';
  let browserUsage = 'Non disponible';
  try { dbCheck = await verifyLocalDatabase(); } catch { dbCheck = false; }
  try {
    if (navigator.storage?.persisted) {
      const persisted = await navigator.storage.persisted();
      persistedText = persisted ? 'Protection accordée' : 'Protection non accordée / non prise en charge';
    }
    if (navigator.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      if (Number.isFinite(estimate.usage)) browserUsage = formatBytes(estimate.usage);
    }
  } catch { /* StorageManager is optional on some iOS versions. */ }

  setMainHTML(`<div class="page-heading"><div><div class="eyebrow">CONFIGURATION</div><h1>Paramètres.</h1><p class="subtitle">Progression, stockage local et sauvegardes.</p></div></div>
    <section class="section settings-section"><div class="section-head"><h2>Statistiques</h2></div>
      <div class="stat-grid"><div class="stat-card"><div class="stat-value">${total}</div><div class="stat-label">Cartes au total</div></div><div class="stat-card"><div class="stat-value">${totalReviews}</div><div class="stat-label">Révisions cumulées</div></div><div class="stat-card"><div class="stat-value">${reviewedToday}</div><div class="stat-label">Révisées aujourd'hui</div></div></div>
      <div class="form-card"><div class="stats-row"><strong>À réviser maintenant</strong><b style="color:var(--blue)">${due}</b></div><div class="stats-row"><span>Nouvelles cartes</span><strong>${newCards}</strong></div><div class="stats-row"><span>En cours d'apprentissage</span><strong>${learning}</strong></div><div class="stats-row" style="border:0"><span>Bien maîtrisées</span><strong style="color:var(--green)">${mastered}</strong></div><div class="progress-track"><div class="progress-fill" style="width:${total ? Math.round(mastered / total * 100) : 0}%"></div></div></div>
    </section>
    <section class="section settings-section"><div class="section-head"><h2>Planification FSRS</h2><span class="eyebrow">MÉMOIRE</span></div><div class="form-card">
      <div class="stats-row"><span>Modèle</span><strong>FSRS-6 · référence 6.6.2</strong></div>
      <div class="stats-row"><span>Paramètres actifs</span><strong>${optimizerLabel}</strong></div>
      <div class="field"><label for="desired-retention">Rétention recherchée : <strong id="retention-value">${Math.round(schedulerSettings.desiredRetention * 100)} %</strong></label><input id="desired-retention" type="range" min="70" max="97" step="1" value="${Math.round(schedulerSettings.desiredRetention * 100)}"><small>90 % est la valeur de départ recommandée. Une valeur plus élevée entraîne des révisions plus rapprochées.</small></div>
      <div class="field"><label for="ds-retention">Rétention visée le jour du DS : <strong id="ds-retention-value">${Math.round(schedulerSettings.dsRetention * 100)} %</strong></label><input id="ds-retention" type="range" min="75" max="98" step="1" value="${Math.round(schedulerSettings.dsRetention * 100)}"><small>Cible distincte du calendrier FSRS. La campagne DS est recalculée après les réponses réelles.</small></div>
      <div class="field"><label for="learning-steps">Étapes d’apprentissage</label><input id="learning-steps" type="text" value="${esc(formatStepSeconds(schedulerSettings.learningSteps))}" placeholder="1m 10m"><small>Durées séparées par espaces : 30s, 1m, 2h. Chaque étape doit rester inférieure à 24 h.</small></div>
      <div class="field"><label for="relearning-steps">Étapes de réapprentissage</label><input id="relearning-steps" type="text" value="${esc(formatStepSeconds(schedulerSettings.relearningSteps))}" placeholder="10m"><small>Étapes utilisées après un oubli en révision.</small></div>
      <div class="field"><label for="maximum-interval">Intervalle maximal (jours)</label><input id="maximum-interval" type="number" min="1" max="36500" step="1" value="${schedulerSettings.maximumInterval}"></div>
      <div class="field"><label for="day-rollover">Début du jour de révision</label><input id="day-rollover" type="number" min="0" max="23" step="1" value="${schedulerSettings.dayRolloverHour}"><small>Heure locale, par défaut 4 h, comme dans Anki.</small></div>
      <div class="section-head settings-subhead"><h3>Enterrement des cartes sœurs</h3><span class="eyebrow">COMPORTEMENT ANKI</span></div>
      <div class="settings-options">
        <label class="settings-option"><input id="bury-new-siblings" type="checkbox" ${schedulerSettings.buryNewSiblings ? 'checked' : ''}><span><strong>Enterrer les nouvelles cartes sœurs</strong><small>Masque les autres cartes nouvelles du même groupe jusqu’au prochain jour de révision.</small></span></label>
        <label class="settings-option"><input id="bury-review-siblings" type="checkbox" ${schedulerSettings.buryReviewSiblings ? 'checked' : ''}><span><strong>Enterrer les cartes de révision sœurs</strong><small>Évite de revoir plusieurs cartes liées le même jour.</small></span></label>
        <label class="settings-option"><input id="bury-interday-siblings" type="checkbox" ${schedulerSettings.buryInterdayLearningSiblings ? 'checked' : ''}><span><strong>Enterrer les apprentissages interjournaliers</strong><small>Les étapes d’apprentissage intrajournalières restent toujours visibles.</small></span></label>
      </div>
      <div class="section-head settings-subhead"><h3>Cartes difficiles à mémoriser (leeches)</h3><span class="eyebrow">COMPORTEMENT ANKI</span></div>
      <div class="form-grid leech-settings-grid">
        <div class="field"><label for="leech-threshold">Seuil d’oublis</label><input id="leech-threshold" type="number" min="0" max="100" step="1" value="${schedulerSettings.leechThreshold}"><small>0 désactive la détection. Déclenchement au seuil, puis à chaque demi-seuil.</small></div>
        <div class="field"><label for="leech-action">Action au seuil</label><select id="leech-action"><option value="suspend" ${schedulerSettings.leechAction === 'suspend' ? 'selected' : ''}>Étiqueter et suspendre</option><option value="tag" ${schedulerSettings.leechAction === 'tag' ? 'selected' : ''}>Étiqueter uniquement</option></select><small>La carte reste dans la bibliothèque et peut être réactivée.</small></div>
      </div>
      <button class="primary-button" data-action="save-scheduler-config">Enregistrer les réglages</button>
      <div class="section-head" style="margin-top:22px"><h3>Optimisation personnelle des paramètres</h3><span class="eyebrow">FSRS-6</span></div>
      <div class="stats-row"><span>Observations exploitables</span><strong>${optimizerStats.trainingObservations}</strong></div>
      <div class="stats-row"><span>Cartes dans l’échantillon</span><strong>${optimizerStats.uniqueCards}</strong></div>
      <div class="field"><label for="optimizer-ignore-before">Ignorer les révisions antérieures au</label><input id="optimizer-ignore-before" type="date" value="${esc(schedulerSettings.optimizerIgnoreBefore || '')}"><small>Utile si les habitudes de réponse ou la provenance des anciennes cartes ont changé. Laisser vide pour utiliser tout l’historique admissible.</small></div>
      <progress id="optimizer-progress" max="1" value="0" style="width:100%;height:8px" ${optimizerBusy ? '' : 'hidden'}></progress>
      <p class="inline-note" id="optimizer-status">${optimizerMeta ? `Dernière optimisation : ${esc(new Date(optimizerMeta.optimizedAt).toLocaleString('fr-FR'))} · ${Number(optimizerMeta.observations)||0} observations. ${optimizerMeta.status === 'full' ? 'Les 21 paramètres ont été ajustés.' : 'Les quatre stabilités initiales ont été ajustées.'}` : 'Aucune optimisation personnelle enregistrée. Les poids génériques FSRS-6 sont utilisés.'} ${optimizerStats.trainingObservations === 0 ? 'Aucune observation exploitable : les poids génériques sont conservés.' : optimizerStats.trainingObservations < 8 ? 'Historique encore trop court pour un ajustement fiable ; FLASH vérifiera les conditions avant de modifier les poids.' : optimizerStats.trainingObservations < 64 ? 'Avec cet historique, seules les stabilités initiales seront ajustées.' : 'L’historique permet de tenter l’ajustement complet des 21 paramètres.'}</p>
      ${optimizerMeta?.status === 'full' && Number.isFinite(Number(optimizerMeta.lossBefore)) && Number.isFinite(Number(optimizerMeta.lossAfter)) ? `<div class="stats-row"><span>Log-loss d’entraînement</span><strong>${Number(optimizerMeta.lossBefore).toFixed(3)} → ${Number(optimizerMeta.lossAfter).toFixed(3)}</strong></div>` : ''}
      <div class="form-actions"><button class="secondary-button" data-action="optimize-fsrs" ${optimizerBusy || !optimizerStats.canOptimize ? 'disabled' : ''}>${optimizerBusy ? 'Optimisation en cours…' : 'Optimiser mes paramètres'}</button><button class="ghost-button" data-action="reset-fsrs-params" ${optimizerBusy || !optimizerMeta ? 'disabled' : ''}>Revenir aux poids génériques</button></div>
      <p class="inline-note">L’optimisation est lancée manuellement, comme dans Anki, et s’exécute dans un Web Worker. Elle n’altère jamais les cartes, l’historique ou leurs échéances ; seuls les poids utilisés pour les prochaines réponses sont mis à jour. Pour l’instant, il s’agit d’une adaptation JavaScript locale de l’algorithme d’optimisation FSRS-RS 6.6.2 : ce n’est pas le binaire Rust officiel et les résultats ne sont pas garantis identiques bit à bit. Une optimisation mensuelle suffit généralement ; utilise « Encore » si tu as oublié et « Difficile » uniquement si tu as retrouvé la réponse.</p>
    </div></section>
    <section class="section settings-section"><div class="section-head"><h2>Stockage sur cet iPhone</h2><span class="storage-status ${dbCheck ? 'ok' : 'bad'}">${dbCheck ? 'Vérifié' : 'À vérifier'}</span></div>
      <div class="form-card"><div class="stats-row"><span>Base de données locale</span><strong>${dbCheck ? 'IndexedDB actif' : 'Indisponible'}</strong></div><div class="stats-row"><span>Cartes enregistrées</span><strong>${total}</strong></div><div class="stats-row"><span>Fichiers médias</span><strong>${media.length} · ${formatBytes(mediaBytes)}</strong></div><div class="stats-row"><span>Journal des révisions</span><strong>${reviewLogCount} événements</strong></div><div class="stats-row"><span>Stockage navigateur utilisé</span><strong>${browserUsage}</strong></div><div class="stats-row" style="border:0"><span>Protection contre l'éviction</span><strong>${esc(persistedText)}</strong></div>
      <p class="inline-note">Chaque carte est enregistrée dans IndexedDB, le stockage local de Safari pour cette application. Le test ci-dessus écrit une donnée temporaire puis la relit depuis la base locale. Aucune carte ni aucun média n'est envoyé à un serveur. iOS garde toutefois le contrôle du stockage du navigateur : une suppression des données Safari ou du site peut effacer les cartes. Une sauvegarde reste indispensable.</p>
      <div class="form-actions"><button class="secondary-button" data-action="verify-storage">Vérifier le stockage</button></div></div>
    </section>
    <section class="section settings-section"><div class="section-head"><h2>Sauvegardes</h2></div><div class="form-card"><p class="inline-note">La sauvegarde inclut les cartes, leur progression et les fichiers audio, images et vidéos. Conserve le fichier exporté dans l'app Fichiers ou sur un autre support.</p><div class="form-actions" style="margin-top:15px"><button class="primary-button" data-action="export-backup">Exporter ma sauvegarde</button><button class="secondary-button" data-action="import-backup">Importer une sauvegarde</button></div></div></section>
    <section class="section settings-section"><div class="section-head"><h2>À propos</h2></div><div class="form-card"><div class="stats-row"><span>Version</span><strong>FLASH 9.0.0</strong></div><div class="stats-row"><span>Algorithme</span><strong>FSRS-6 · scheduler JavaScript compatible · RNG déterministe</strong></div><div class="stats-row"><span>Mode hors ligne</span><strong style="color:var(--green)">Disponible après installation</strong></div><div class="stats-row" style="border:0"><span>Serveur de données</span><strong>Aucun</strong></div></div></section>
    <section class="section"><button class="danger-button" data-action="erase-all">Supprimer toutes mes données</button></section>`);
  const retention = document.getElementById('desired-retention');
  retention?.addEventListener('input', () => { const output = document.getElementById('retention-value'); if (output) output.textContent = `${retention.value} %`; });
  const dsRetention = document.getElementById('ds-retention');
  dsRetention?.addEventListener('input', () => { const output = document.getElementById('ds-retention-value'); if (output) output.textContent = `${dsRetention.value} %`; });
  const optimizeButton = main.querySelector('[data-action="optimize-fsrs"]');
  if (optimizerBusy && optimizeButton) optimizeButton.disabled = true;
}

async function exportBackup() {
  try {
    showToast('Préparation de la sauvegarde…', 5000);
    const cards = [];
    for (const card of allCards) {
      const copy = { ...card };
      for (const key of ['questionMedia', 'answerMedia']) {
        copy[key] = await Promise.all((card[key] || []).map(async (media) => ({ id: media.id, name: media.name, type: media.type, size: media.size, base64: await blobToBase64(media.blob) })));
      }
      cards.push(copy);
    }
    const reviewLogs = await dbGetAll('reviewLogs');
  const backup = { format: 'FLASH_BACKUP', version: 3, exportedAt: new Date().toISOString(), decks: allDecks, cards, reviewLogs, examPlans, schedulerSettings };
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `flash-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    showToast('Sauvegarde exportée. Conserve ce fichier en lieu sûr.');
  } catch (error) { showToast(`Échec de la sauvegarde : ${error.message}`); }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error || new Error('Lecture média impossible.'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64, type) {
  const binary = atob(base64);
  const chunks = [];
  for (let offset = 0; offset < binary.length; offset += 1024 * 512) {
    const slice = binary.slice(offset, offset + 1024 * 512);
    const bytes = new Uint8Array(slice.length);
    for (let i = 0; i < slice.length; i++) bytes[i] = slice.charCodeAt(i);
    chunks.push(bytes);
  }
  return new Blob(chunks, { type: type || 'application/octet-stream' });
}

async function importBackupFile(file) {
  const text = await file.text();
  const backup = JSON.parse(text);
  if (backup.format !== 'FLASH_BACKUP' || ![1, 2, 3].includes(backup.version) || !Array.isArray(backup.decks) || !Array.isArray(backup.cards)) throw new Error('Ce fichier ne semble pas être une sauvegarde FLASH valide.');
  if (!confirm(`Importer ${backup.cards.length} cartes et ${backup.decks.length} chapitres ? Les éléments portant le même identifiant seront remplacés.`)) return;
  for (const deck of backup.decks) await dbPut('decks', deck);
  for (const source of backup.cards) {
    const card = { ...source };
    for (const key of ['questionMedia', 'answerMedia']) {
      card[key] = await Promise.all((source[key] || []).map(async (media) => ({ id: media.id || uid(), name: media.name, type: media.type, size: media.size, blob: base64ToBlob(media.base64 || '', media.type) })));
    }
    if (!card.schedulerState) card.schedulerState = schedulerStateOf(card);
    if (!card.schedulerVersion) card.schedulerVersion = FSRS.VERSION;
    if (!card.fsrsCardId) card.fsrsCardId = ANKI_RNG.stableCardId(card.id).toString();
    if (!Number.isFinite(Number(card.learningRemaining))) card.learningRemaining = card.schedulerState === 'relearning' ? 1 : (card.schedulerState === 'learning' ? 2 : 0);
    await dbPut('cards', card);
  }
  if (backup.schedulerSettings) { schedulerSettings = normalizeSchedulerSettings(backup.schedulerSettings); await dbPut('settings', { key: 'schedulerConfig', value: schedulerSettings }); }
  if (Array.isArray(backup.examPlans)) { examPlans = backup.examPlans; await dbPut('settings', { key: 'examPlans', value: examPlans }); }
  for (const log of (Array.isArray(backup.reviewLogs) ? backup.reviewLogs : [])) {
    if (log?.id && (log?.c || log?.cardId)) { const compact = log.c ? log : { id: log.id, c: log.cardId, t: log.reviewedAt, g: log.grade, e: log.elapsedDays, iv0: log.scheduledDaysBefore, du0: log.dueAtBefore, ms: log.responseTimeMs, late: log.daysLate, s0: log.stabilityBefore, d0: log.difficultyBefore, s1: log.stabilityAfter, d1: log.difficultyAfter, r: log.retrievabilityBefore, du1: log.dueAtAfter, iv1: log.scheduledDaysAfter, st0: log.stateBefore, st1: log.stateAfter, m: log.model }; await dbPut('reviewLogs', compact); }
  }
  await refreshData();
  view = 'home'; render();
  showToast('Sauvegarde restaurée avec succès.');
}

function startEditCard(cardId) {
  const sourceCard = allCards.find(card => card.id === cardId);
  editReturnDeckId = sourceCard?.deckId || selectedDeckId || null;
  selectedDeckId = editReturnDeckId;
  editingCardId = cardId;
  createMode = 'manual';
  view = 'create';
  render();
}

async function deleteCard(cardId) {
  if (!confirm('Supprimer définitivement cette flashcard ?')) return;
  await deleteCardsAndLogs([cardId]);
  await refreshData();
  if (selectedDeckId) renderDeckDetail(selectedDeckId); else renderLibrary();
  showToast('Flashcard supprimée.');
}

async function deleteDeck(deckId) {
  const deck = getDeck(deckId);
  if (!deck) return;
  const cards = allCards.filter((card) => card.deckId === deckId);
  if (!confirm(`Supprimer le chapitre « ${deck.subject} · ${deck.chapter} » et ses ${cards.length} carte(s) ? Cette action est définitive.`)) return;
  await deleteCardsAndLogs(cards.map(card => card.id));
  await dbDelete('decks', deckId);
  examPlans = examPlans.map(plan => ({ ...plan, scopes: (plan.scopes || []).flatMap(scope => { if (scope.subject !== deck.subject || !scope.chapters?.length) return [scope]; const chapters = scope.chapters.filter(id => id !== deckId); return chapters.length ? [{ ...scope, chapters }] : []; }) }));
  await dbPut('settings', { key: 'examPlans', value: examPlans });
  await refreshData();
  selectedDeckId = null; renderLibrary();
  showToast('Chapitre supprimé.');
}

async function deleteSubject(subject) {
  const decks = allDecks.filter(deck => (deck.subject || 'Sans matière') === subject);
  if (!decks.length) return;
  const ids = new Set(decks.map(deck => deck.id));
  const cards = allCards.filter(card => ids.has(card.deckId));
  if (!confirm(`Supprimer la matière « ${subject} », ses ${decks.length} chapitre(s), ses ${cards.length} carte(s) et leur historique ? Cette action est définitive.`)) return;
  await deleteCardsAndLogs(cards.map(card => card.id));
  for (const deck of decks) await dbDelete('decks', deck.id);
  examPlans = examPlans.map(plan => ({ ...plan, scopes: (plan.scopes || []).filter(scope => scope.subject !== subject) }));
  await dbPut('settings', { key: 'examPlans', value: examPlans });
  await refreshData();
  selectedDeckId = null;
  expandedSubjects.delete(subject);
  renderLibrary();
  showToast('Matière, chapitres, cartes et historique supprimés.');
}

async function reviewSpecificDeck(deckId) {
  const deckCards = getDueCards().filter(card => card.deckId === deckId);
  if (!deckCards.length) return showToast('Aucune carte de ce chapitre n’est disponible maintenant.');
  window.__flashReviewFilter = null;
  view = 'review';
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === 'review'));
  startSpacedSession(deckCards);
}

async function eraseAll() {
  if (!confirm('Effacer toutes les cartes, tous les chapitres et tous les médias enregistrés sur cet iPhone ?')) return;
  if (!confirm('Dernière confirmation : cette suppression ne peut pas être annulée. As-tu une sauvegarde ?')) return;
  const database = await openDB();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(['cards', 'decks', 'settings', 'reviewLogs'], 'readwrite');
    transaction.objectStore('cards').clear(); transaction.objectStore('decks').clear(); transaction.objectStore('settings').clear(); transaction.objectStore('reviewLogs').clear();
    transaction.oncomplete = resolve; transaction.onerror = () => reject(transaction.error);
  });
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls.clear();
  schedulerSettings = normalizeSchedulerSettings(null); examPlans = [];
  await refreshData(); view = 'home'; render(); showToast('Toutes les données ont été effacées.');
}

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(PROMPT_IA);
    showToast('Prompt IA copié. Colle-le dans ton assistant IA.');
  } catch {
    const area = document.createElement('textarea'); area.value = PROMPT_IA; document.body.appendChild(area); area.select();
    const success = document.execCommand('copy'); area.remove();
    showToast(success ? 'Prompt IA copié.' : 'Copie impossible sur ce navigateur.');
  }
}

main.addEventListener('change', (event) => {
  const input=event.target;
  if(input.matches('[data-scope-subject]') && input.checked){
    input.closest('.scope-subject')?.querySelectorAll('[data-scope-chapter]').forEach(chapter=>chapter.checked=false);
  } else if(input.matches('[data-scope-chapter]') && input.checked){
    const parent=input.closest('.scope-subject')?.querySelector('[data-scope-subject]');
    if(parent) parent.checked=false;
  }
});

main.addEventListener('click', async (event) => {
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) { setView(viewButton.dataset.view); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  try {
    if (action === 'start-review') { window.__flashReviewFilter=null; view='review'; document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='review')); startSpacedSession(); }
    else if (action === 'review-setup') { reviewEarlyIds.clear();reviewStartedCardId=null;reviewStartedAt=0;reviewMode='spaced';reviewSetup=true;window.__flashReviewFilter=null;reviewRevealed=false;reviewOrder=[];activeReviewCardId=null;view='review';renderReview();document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='review')); }
    else if(action==='toggle-subject'){const sub=button.dataset.subject;expandedSubjects.has(sub)?expandedSubjects.delete(sub):expandedSubjects.add(sub);renderLibrary();}
    else if(action==='delete-subject'){await deleteSubject(button.dataset.subject);}
    else if(action==='toggle-deck-suspension'){const deck=getDeck(button.dataset.id);if(!deck)return;deck.suspended=deck.suspended!==true;await dbPut('decks',deck);await refreshData({refreshLogs:false});showToast(deck.suspended?'Chapitre désactivé : ses cartes sont mises en pause.':'Chapitre réactivé : les échéances d’origine sont conservées.');if(selectedDeckId===deck.id)renderDeckDetail(deck.id);else renderLibrary();}
    else if(action==='toggle-card-suspension'){const card=allCards.find(item=>item.id===button.dataset.id);if(!card)return;const next=ANKI_QUEUE.isSuspended(card)?ANKI_QUEUE.unsuspend(card):ANKI_QUEUE.suspend(card);await dbPut('cards',next);await refreshData({refreshLogs:false});showToast(next.suspended?'Carte suspendue.':'Carte réactivée : son échéance d’origine est conservée.');renderDeckDetail(card.deckId);}
    else if(action==='bury-card'){const card=allCards.find(item=>item.id===button.dataset.id);if(!card)return;if(ANKI_QUEUE.isSuspended(card))return showToast('Une carte suspendue ne peut pas être enterrée.');const next=ANKI_QUEUE.bury(card,'manual',schedulerNextDayStart());await dbPut('cards',next);await refreshData({refreshLogs:false});reviewOrder=reviewOrder.filter(id=>id!==card.id);showToast('Carte enterrée jusqu’au prochain jour de révision.');renderDeckDetail(card.deckId);}
    else if(action==='unbury-card'){const card=allCards.find(item=>item.id===button.dataset.id);if(!card)return;await dbPut('cards',ANKI_QUEUE.unbury(card));await refreshData({refreshLogs:false});showToast('Carte déterrée.');renderDeckDetail(card.deckId);}
    else if(action==='unbury-deck'){const deckId=button.dataset.id;const updates=allCards.filter(card=>card.deckId===deckId&&ANKI_QUEUE.isBuried(card)).map(ANKI_QUEUE.unbury);for(const card of updates)await dbPut('cards',card);await refreshData({refreshLogs:false});showToast(`${updates.length} carte(s) déterrée(s).`);renderDeckDetail(deckId);}
    else if(action==='unbury-all'){const updates=allCards.filter(card=>ANKI_QUEUE.isBuried(card)).map(ANKI_QUEUE.unbury);for(const card of updates)await dbPut('cards',card);await refreshData({refreshLogs:false});showToast(`${updates.length} carte(s) déterrée(s).`);renderLibrary();}
    else if(action==='save-exam'){const date=document.getElementById('exam-date')?.value||'';if(!date)return showToast('Choisis une date pour ce DS.');if(date<localDateInputValue())return showToast('La date du DS doit être aujourd’hui ou dans le futur.');const scopes=collectScopes('exam');const title=String(document.getElementById('exam-title')?.value||'').trim().slice(0,60)||'Devoir surveillé';const plan={id:uid(),date,title,scopes,allSubjects:scopes.length===0,campaignVersion:'fsrs6-projection-v1',createdAt:Date.now()};examPlans.push(plan);await dbPut('settings',{key:'examPlans',value:examPlans});showToast('Programme DS créé. La projection sera recalculée après chaque réponse.');renderReview();}
    else if(action==='save-scheduler-config'){const input=document.getElementById('desired-retention');const dsInput=document.getElementById('ds-retention');const learningInput=document.getElementById('learning-steps');const relearningInput=document.getElementById('relearning-steps');const maxInput=document.getElementById('maximum-interval');const rolloverInput=document.getElementById('day-rollover');const ignoreInput=document.getElementById('optimizer-ignore-before');schedulerSettings=normalizeSchedulerSettings({...schedulerSettings,desiredRetention:Number(input?.value||90)/100,dsRetention:Number(dsInput?.value||95)/100,learningSteps:parseStepInput(learningInput?.value, schedulerSettings.learningSteps),relearningSteps:parseStepInput(relearningInput?.value, schedulerSettings.relearningSteps),maximumInterval:clamp(Number(maxInput?.value||36500),1,36500),dayRolloverHour:clamp(Number(rolloverInput?.value||0),0,23),optimizerIgnoreBefore:ignoreInput?.value||'',buryNewSiblings:document.getElementById('bury-new-siblings')?.checked===true,buryReviewSiblings:document.getElementById('bury-review-siblings')?.checked===true,buryInterdayLearningSiblings:document.getElementById('bury-interday-siblings')?.checked===true,leechThreshold:clamp(Number(document.getElementById('leech-threshold')?.value ?? 8),0,100),leechAction:document.getElementById('leech-action')?.value==='tag'?'tag':'suspend'});await dbPut('settings',{key:'schedulerConfig',value:schedulerSettings});await refreshData();showToast(`Réglages FSRS enregistrés · rétention ${Math.round(schedulerSettings.desiredRetention*100)} %.`);renderSettings();}
    else if(action==='optimize-fsrs'){await runFsrsOptimization();}
    else if(action==='reset-fsrs-params'){if(!confirm('Revenir aux poids FSRS-6 génériques ? Les cartes et leurs échéances ne seront pas modifiées.'))return;schedulerSettings=normalizeSchedulerSettings({...schedulerSettings,weights:Array.from(FSRS.DEFAULT_WEIGHTS),optimizerMeta:null});await dbPut('settings',{key:'schedulerConfig',value:schedulerSettings});showToast('Poids génériques FSRS-6 restaurés.');renderSettings();}
    else if(action==='delete-exam'){examPlans=examPlans.filter(plan=>plan.id!==button.dataset.id);await dbPut('settings',{key:'examPlans',value:examPlans});showToast('DS supprimé.');renderReview();}
    else if(action==='review-exam'){const plan=examPlans.find(item=>item.id===button.dataset.id);if(!plan)return;const cards=scopeCards(plan.scopes||[],Boolean(plan.allSubjects));if(!cards.length)return showToast('Aucune carte dans le programme de ce DS.');window.__flashReviewFilter=null;view='review';document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='review'));startSpacedSession(cards);}
    else if(action==='start-spaced'||action==='continue-spaced'){startSpacedSession();}
    else if(action==='start-white'){reviewEarlyIds.clear();whiteStartedCardId=null;whiteStartedAt=0;const scope=collectScopes('white');const queue=shuffleCards(scopeCards(scope));if(!queue.length)return showToast('Aucune carte dans ce périmètre.');whiteSession={queue:queue.map(c=>c.id),currentId:queue[0].id,attempted:0,failed:[]};reviewMode='white';reviewSetup=false;reviewRevealed=false;renderReview();}
    else if(action==='white-fail'){const now=Date.now();const log={id:uid(),c:whiteSession.currentId,t:now,g:1,ms:Math.max(0,now-(whiteStartedAt||now)),k:'w',m:'none'};await dbPut('reviewLogs',log);reviewLogCount += 1;whiteSession.failed.push(whiteSession.currentId);whiteSession.attempted++;whiteStartedCardId=null;whiteStartedAt=0;const id=whiteSession.queue.shift();whiteSession.queue.push(id);whiteSession.currentId=whiteSession.queue[0]||null;reviewRevealed=false;renderWhiteReview();}
    else if(action==='white-pass'){const now=Date.now();const log={id:uid(),c:whiteSession.currentId,t:now,g:3,ms:Math.max(0,now-(whiteStartedAt||now)),k:'w',m:'none'};await dbPut('reviewLogs',log);reviewLogCount += 1;whiteSession.attempted++;whiteStartedCardId=null;whiteStartedAt=0;whiteSession.queue.shift();whiteSession.currentId=whiteSession.queue[0]||null;reviewRevealed=false;renderWhiteReview();}
    else if (action === 'reveal') { reviewRevealed = true; renderReview(); }
    else if (action === 'rate') { await rateCurrentCard(button.dataset.rating); }
    else if (action === 'create-mode') { createMode = button.dataset.mode; editingCardId = null; editReturnDeckId = null; renderCreate(); }
    else if (action === 'show-manual') { createMode = 'manual'; renderCreate(); }
    else if (action === 'cancel-edit') { const returnDeckId = editReturnDeckId || allCards.find(card => card.id === editingCardId)?.deckId || selectedDeckId; editingCardId = null; editReturnDeckId = null; selectedDeckId = returnDeckId || null; view = 'library'; if (selectedDeckId) renderDeckDetail(selectedDeckId); else renderLibrary(); }
    else if (action === 'copy-format') await copyPrompt();
    else if (action === 'open-deck') { selectedDeckId = button.dataset.id; renderDeckDetail(selectedDeckId); }
    else if (action === 'back-library') { selectedDeckId = null; renderLibrary(); }
    else if (action === 'add-to-deck') { selectedDeckId = button.dataset.id; editingCardId = null; createMode = 'manual'; const deck = getDeck(selectedDeckId); createBatch = { count: 0, subject: deck?.subject || '', chapter: deck?.chapter || '', deckId: selectedDeckId }; view = 'create'; render(); }
    else if (action === 'delete-deck') await deleteDeck(button.dataset.id);
    else if (action === 'edit-card') startEditCard(button.dataset.id);
    else if (action === 'delete-card') await deleteCard(button.dataset.id);
    else if (action === 'review-deck') await reviewSpecificDeck(button.dataset.id);
    else if (action === 'clear-review-filter') { window.__flashReviewFilter = null; reviewRevealed = false; const due = getDueCards(); reviewSession = { reviewed: 0, total: due.length }; renderReview(); }
    else if (action === 'finish-create') { const deckId = createBatch.deckId; editingCardId = null; createBatch = { count: 0, subject: '', chapter: '', deckId: null }; view = 'library'; selectedDeckId = deckId || null; if (selectedDeckId) renderDeckDetail(selectedDeckId); else renderLibrary(); }
    else if (action === 'verify-storage') { const ok = await verifyLocalDatabase(); showToast(ok ? 'Stockage local vérifié : lecture et écriture fonctionnent.' : 'Le stockage local ne répond pas correctement.'); if (view === 'settings') renderSettings(); }
    else if (action === 'export-backup') await exportBackup();
    else if (action === 'import-backup') document.getElementById('backup-import-input').click();
    else if (action === 'erase-all') await eraseAll();
  } catch (error) { ratingInProgress = false; showToast(error.message || 'Une erreur est survenue.'); }
});

document.querySelectorAll('[data-view]').forEach((button) => {
  if (button.closest('main')) return;
  button.addEventListener('click', () => setView(button.dataset.view));
});

document.getElementById('settings-shortcut').addEventListener('click', () => setView('settings'));
document.getElementById('backup-import-input').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try { await importBackupFile(file); } catch (error) { showToast(error.message || 'Import de sauvegarde impossible.'); }
  event.target.value = '';
});

function updateConnectionState() {
  const node = document.getElementById('connection-state');
  if (!node) return;
  node.innerHTML = navigator.onLine ? '<i></i> En ligne' : '<i style="background:var(--orange)"></i> Hors ligne';
}
window.addEventListener('online', updateConnectionState);
window.addEventListener('offline', updateConnectionState);
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'review' && !reviewSetup && reviewMode === 'spaced') renderReview(); });

async function init() {
  try {
    const savedScheduler = await dbGet('settings', 'schedulerConfig');
    schedulerSettings = normalizeSchedulerSettings(savedScheduler?.value);
    await refreshData();
    const savedPlans = await dbGet('settings', 'examPlans');
    if (Array.isArray(savedPlans?.value)) {
      examPlans = savedPlans.value.map(plan => ({ ...plan, allSubjects: typeof plan.allSubjects === 'boolean' ? plan.allSubjects : !(Array.isArray(plan.scopes) && plan.scopes.length) }));
      if (examPlans.some((plan, index) => plan.allSubjects !== savedPlans.value[index]?.allSubjects)) await dbPut('settings', { key: 'examPlans', value: examPlans });
    } else { const legacy = await dbGet('settings', 'examPlan'); examPlans = normalizeLegacyExam(legacy?.value); if (examPlans.length) await dbPut('settings',{key:'examPlans',value:examPlans}); }
    updateConnectionState();
    render();
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('./sw.js?v=9.0.0', { updateViaCache: 'none' }).catch((error) => console.warn('Service worker non enregistré :', error));
    }
    if (navigator.storage?.persist) {
      try { storagePersisted = await navigator.storage.persist(); } catch { storagePersisted = false; }
    }
  } catch (error) {
    setMainHTML(`<div class="empty-state"><h3>Impossible de démarrer FLASH.</h3><p>${esc(error.message || 'La base de données locale n’est pas accessible.')}</p><p>Essaie de fermer puis rouvrir l’application.</p></div>`);
  }
}

init();
