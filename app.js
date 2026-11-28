/* FLASH — application de flashcards locale. Aucune donnée n'est envoyée sur un serveur. */
'use strict';

const DB_NAME = 'flash-local-v1';
const DB_VERSION = 1;
const MAX_FILE_BYTES = 60 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;
const PROMPT_IA = `Tu es un expert en pédagogie et en répétition espacée. Transforme mon cours en flashcards précises, autonomes et utiles pour mémoriser activement.\n\nRÈGLES :\n- Une seule connaissance importante par carte.\n- Questions claires, sans ambiguïté, compréhensibles sans relire le cours.\n- Réponses courtes mais suffisamment exactes ; conserve les définitions, dates, formules, unités et nuances importantes.\n- Évite les questions trop larges, les doublons et les réponses qui ne répondent pas directement à la question.\n- Pour une formule, demande aussi la signification des variables et les conditions d'utilisation si elles sont importantes.\n- N'invente aucune information. Si le cours est incomplet, reste fidèle au document.\n- Ajoute quelques tags utiles, séparés par des points-virgules.\n- Réponds uniquement avec le format FLASH v2 ci-dessous, sans introduction, sans conclusion et sans bloc de code.\n\nFORMAT OBLIGATOIRE :\n#FLASHCARDS:2\n#SUBJECT: Matière\n#CHAPTER: Chapitre\n##CARD\nQ: Question\nA: Réponse\nTAGS: tag1; tag2\n##CARD\nQ: Deuxième question\nA: Deuxième réponse\nTAGS: tag1\n\nCOURS À TRANSFORMER :\n[COLLE ICI TON COURS]`;

let dbPromise;
let allCards = [];
let allDecks = [];
let view = 'home';
let reviewRevealed = false;
let editingCardId = null;
let createMode = 'manual';
let libraryQuery = '';
let selectedDeckId = null;
let reviewSession = { reviewed: 0, total: 0 };
let createBatch = { count: 0, subject: '', chapter: '', deckId: null };
let storagePersisted = null;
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

async function refreshData() {
  let [cards, decks] = await Promise.all([dbGetAll('cards'), dbGetAll('decks')]);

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

function fullDateLabel(date = new Date()) {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

function getDueCards() {
  const now = Date.now();
  const filter = window.__flashReviewFilter;
  return allCards.filter((card) => (card.dueAt || 0) <= now && (!filter || filter.has(card.id))).sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0));
}

function updateNavCount() {
  const counter = document.getElementById('nav-due-count');
  if (counter) {
    const count = allCards.filter((card) => (card.dueAt || 0) <= Date.now()).length;
    counter.textContent = count > 99 ? '99+' : String(count);
    counter.hidden = count === 0;
  }
}

function setView(nextView) {
  if (nextView !== 'review') window.__flashReviewFilter = null;
  if (nextView === 'review') {
    window.__flashReviewFilter = null;
    const due = getDueCards();
    reviewSession = { reviewed: 0, total: due.length };
    reviewRevealed = false;
  }
  if (nextView === 'create') {
    selectedDeckId = null;
    editingCardId = null;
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

function cardSideHTML(card, side) {
  const text = side === 'question' ? card.question : card.answer;
  const links = side === 'question' ? card.questionLinks : card.answerLinks;
  return `<div class="card-text">${esc(text)}</div>${mediaHTML(card, side)}${linksHTML(links)}`;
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
  const recentDecks = [...allDecks].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 4);
  main.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow">TON ESPACE DE RÉVISION</div><h1>Bonjour.</h1><p class="subtitle">${esc(fullDateLabel())} · Avance à ton rythme.</p></div></div>
    <section class="hero-card">
      <div class="hero-top"><span class="hero-label">Pile du jour</span><span class="hero-date">Toutes matières confondues</span></div>
      <div class="hero-number">${due.length}</div><div class="hero-caption">${due.length === 1 ? 'carte à réviser maintenant' : 'cartes à réviser maintenant'}</div>
      <div class="hero-footer"><span class="hero-meta">${allCards.length} cartes · ${allDecks.length} chapitres</span><button class="primary-button" data-action="start-review" ${due.length ? '' : 'disabled'}>Commencer <span>→</span></button></div>
    </section>
    <section class="section"><div class="section-head"><h2>Accès rapide</h2></div><div class="quick-actions">
      <button class="action-card" data-view="create"><span class="action-icon">＋</span><span><strong>Créer des cartes</strong><small>À la main ou avec l'IA</small></span></button>
      <button class="action-card" data-view="library"><span class="action-icon">▦</span><span><strong>Bibliothèque</strong><small>Matières et chapitres</small></span></button>
    </div></section>
    <section class="section"><div class="section-head"><h2>Mes chapitres</h2><button class="section-link" data-view="library">Tout voir →</button></div>
      ${recentDecks.length ? `<div class="deck-list">${recentDecks.map((deck) => deckRowHTML(deck)).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">▤</div><h3>Ta bibliothèque est prête.</h3><p>Crée tes premières cartes pour construire ton espace de révision.</p><button class="primary-button" data-view="create">Créer des cartes</button></div>`}
    </section>`;
}

function deckRowHTML(deck) {
  const cards = allCards.filter((card) => card.deckId === deck.id);
  const due = cards.filter((card) => (card.dueAt || 0) <= Date.now()).length;
  return `<button class="deck-card deck-card-button" data-action="open-deck" data-id="${esc(deck.id)}"><div class="deck-symbol">▤</div><div class="deck-info"><strong>${esc(deck.chapter || 'Sans chapitre')}</strong><small>${esc(deck.subject)} · ${cards.length} cartes</small></div><span class="deck-due">${due ? `${due} dues` : 'À jour'}</span></button>`;
}

function renderReview() {
  const due = getDueCards();
  if (!due.length) {
    const deckFilterActive = window.__flashReviewFilter instanceof Set;
    main.innerHTML = deckFilterActive
      ? `<div class="page-heading"><div><div class="eyebrow">RÉVISION DU CHAPITRE</div><h1>Chapitre terminé.</h1><p class="subtitle">Tu as terminé les cartes dues de ce chapitre.</p></div></div><div class="empty-state" style="margin-top:30px"><div class="empty-icon">✓</div><h3>Bien joué.</h3><p>Tu peux revenir à la pile globale pour continuer les révisions d'autres matières.</p><button class="primary-button" data-action="clear-review-filter">Continuer avec la pile du jour</button></div>`
      : `<div class="page-heading"><div><div class="eyebrow">RÉVISION ESPACÉE</div><h1>Tout est à jour.</h1><p class="subtitle">Tu as terminé les cartes qui étaient dues. Les prochaines reviendront automatiquement.</p></div></div>
      <div class="empty-state" style="margin-top:30px"><div class="empty-icon">✓</div><h3>Bien joué.</h3><p>Aucune carte n'est due pour le moment. Les cartes marquées « Encore » reviendront dans 10 minutes.</p><button class="primary-button" data-view="library">Ouvrir ma bibliothèque</button></div>
      <section class="section"><div class="quick-actions"><button class="action-card" data-view="create"><span class="action-icon">＋</span><span><strong>Ajouter des cartes</strong><small>Continuer à apprendre</small></span></button><button class="action-card" data-view="library"><span class="action-icon">▦</span><span><strong>Bibliothèque</strong><small>Parcourir les chapitres</small></span></button></div></section>`;
    return;
  }
  const card = due[0];
  const deck = getDeck(card.deckId);
  if (!reviewSession.total) reviewSession = { reviewed: 0, total: due.length };
  const specificPile = window.__flashReviewFilter instanceof Set;
  const sessionTotal = Math.max(reviewSession.total, reviewSession.reviewed + due.length, 1);
  const position = Math.min(reviewSession.reviewed + 1, sessionTotal);
  const progress = Math.min(100, Math.round((reviewSession.reviewed / sessionTotal) * 100));
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">${specificPile ? 'RÉVISION DE CE CHAPITRE' : 'RÉVISION ESPACÉE'}</div><h1>${specificPile ? 'Continue.' : 'À toi de jouer.'}</h1><p class="subtitle">${specificPile ? 'Tu révises les cartes dues de ce chapitre.' : 'Toutes les matières sont regroupées dans une seule session.'}</p></div></div>
    <div class="review-progress"><span>Carte ${position} sur ${sessionTotal}</span><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><span>${due.length} restantes</span></div>
    <div class="card-stack"><article class="flashcard">
      <div class="card-meta"><span class="card-tag">${esc(deck ? `${deck.subject} · ${deck.chapter}` : 'Sans dossier')}</span><span>${card.repetitions || 0} réussite(s)</span></div>
      <div class="card-side-label">QUESTION</div>${cardSideHTML(card, 'question')}
      ${reviewRevealed ? `<hr class="separator"><div class="card-side-label">RÉPONSE</div>${cardSideHTML(card, 'answer')}` : ''}
    </article></div>
    ${reviewRevealed ? `<div class="section"><p class="card-hint">Comment évalues-tu ta réponse ?</p><div class="rating-grid">
      <button class="rating-button again" data-action="rate" data-rating="again"><strong>Encore</strong><small>10 min</small></button>
      <button class="rating-button hard" data-action="rate" data-rating="hard"><strong>Difficile</strong><small>${nextIntervalPreview(card, 'hard')}</small></button>
      <button class="rating-button good" data-action="rate" data-rating="good"><strong>Bien</strong><small>${nextIntervalPreview(card, 'good')}</small></button>
      <button class="rating-button easy" data-action="rate" data-rating="easy"><strong>Facile</strong><small>${nextIntervalPreview(card, 'easy')}</small></button>
    </div></div>` : `<button class="primary-button reveal-button" data-action="reveal">Afficher la réponse <span>↓</span></button>`}
    <p class="card-hint">${esc(getDeckName(card.deckId))} · Répétition espacée</p>`;
}

function nextIntervalPreview(card, rating) {
  if ((card.repetitions || 0) === 0) return rating === 'easy' ? '4 jours' : '1 jour';
  if ((card.repetitions || 0) === 1) return rating === 'hard' ? '2 jours' : rating === 'easy' ? '5 jours' : '3 jours';
  const factor = Number(card.easeFactor || 2.5);
  const interval = Number(card.interval || 1);
  const days = rating === 'hard' ? Math.max(1, Math.round(interval * 1.2)) : rating === 'easy' ? Math.max(1, Math.round(interval * factor * 1.3)) : Math.max(1, Math.round(interval * factor));
  return `${days} j`;
}

async function rateCurrentCard(rating) {
  const card = getDueCards()[0];
  if (!card) return;
  const now = Date.now();
  card.lastReviewedAt = now;
  card.totalReviews = (card.totalReviews || 0) + 1;
  const previousReps = card.repetitions || 0;
  let ease = Number(card.easeFactor || 2.5);

  if (rating === 'again') {
    card.repetitions = 0;
    card.lapses = (card.lapses || 0) + 1;
    card.interval = 0;
    card.easeFactor = Math.max(1.3, ease - 0.2);
    card.dueAt = now + 10 * 60 * 1000;
  } else {
    const quality = rating === 'hard' ? 3 : rating === 'good' ? 4 : 5;
    const difference = 5 - quality;
    ease = Math.max(1.3, ease + (0.1 - difference * (0.08 + difference * 0.02)));
    card.easeFactor = Number(ease.toFixed(2));
    let nextDays;
    if (previousReps === 0) nextDays = rating === 'easy' ? 4 : 1;
    else if (previousReps === 1) nextDays = rating === 'hard' ? 2 : rating === 'easy' ? 5 : 3;
    else if (rating === 'hard') nextDays = Math.max(1, Math.round((card.interval || 1) * 1.2));
    else if (rating === 'easy') nextDays = Math.max(1, Math.round((card.interval || 1) * ease * 1.3));
    else nextDays = Math.max(1, Math.round((card.interval || 1) * ease));
    card.interval = nextDays;
    card.repetitions = previousReps + 1;
    card.dueAt = now + nextDays * DAY;
  }
  await dbPut('cards', card);
  reviewSession.reviewed += 1;
  await refreshData();
  reviewRevealed = false;
  renderReview();
  showToast(rating === 'again' ? 'Carte à revoir dans 10 minutes.' : `Prochaine révision : ${dateLabel(card.dueAt)}.`);
}

function renderLibrary() {
  if (selectedDeckId) { renderDeckDetail(selectedDeckId); return; }
  const query = libraryQuery.trim().toLocaleLowerCase('fr');
  const filtered = allDecks.filter((deck) => !query || [deck.subject, deck.chapter].some((value) => String(value).toLocaleLowerCase('fr').includes(query)) || allCards.some((card) => card.deckId === deck.id && `${card.question} ${card.answer}`.toLocaleLowerCase('fr').includes(query)));
  const subjects = [...new Set(filtered.map((deck) => deck.subject || 'Sans matière'))].sort((a, b) => a.localeCompare(b, 'fr'));
  let groups = '';
  for (const subject of subjects) {
    const subjectDecks = filtered.filter((deck) => (deck.subject || 'Sans matière') === subject);
    const chapters = [...new Set(subjectDecks.map((deck) => deck.chapter || 'Sans chapitre'))].sort((a, b) => a.localeCompare(b, 'fr'));
    groups += `<div class="subject-heading">${esc(subject)}</div>`;
    for (const chapter of chapters) {
      groups += `<div class="chapter-heading">${esc(chapter)}</div>`;
      groups += subjectDecks.filter((deck) => (deck.chapter || 'Sans chapitre') === chapter).map((deck) => {
        const cards = allCards.filter((card) => card.deckId === deck.id);
        const due = cards.filter((card) => (card.dueAt || 0) <= Date.now()).length;
        return `<div class="library-deck"><div class="library-deck-top"><div class="deck-symbol">▤</div><div class="deck-info" data-action="open-deck" data-id="${esc(deck.id)}"><strong>${esc(deck.chapter)}</strong><small>${cards.length} cartes · ${due} à réviser</small></div><div class="mini-actions"><button class="mini-button" title="Ajouter une carte" data-action="add-to-deck" data-id="${esc(deck.id)}">＋</button><button class="mini-button" title="Supprimer le chapitre" data-action="delete-deck" data-id="${esc(deck.id)}">×</button></div></div></div>`;
      }).join('');
    }
  }
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">TON ORGANISATION</div><h1>Bibliothèque.</h1><p class="subtitle">Retrouve tes cartes par matière et par chapitre.</p></div><button class="primary-button" data-view="create">＋ Créer</button></div>
    <div class="search-row"><input class="search-input" id="library-search" type="search" placeholder="Rechercher une matière, un chapitre ou une carte…" value="${esc(libraryQuery)}" autocomplete="off"></div>
    ${filtered.length ? groups : `<div class="empty-state"><div class="empty-icon">⌕</div><h3>${allDecks.length ? 'Aucun résultat.' : 'Aucun chapitre pour le moment.'}</h3><p>${allDecks.length ? 'Essaie un autre terme de recherche.' : 'Crée une matière et un chapitre pour organiser tes cartes.'}</p>${allDecks.length ? '' : '<button class="primary-button" data-view="create">Créer des cartes</button>'}</div>`}`;
  const search = document.getElementById('library-search');
  search?.addEventListener('input', (event) => { libraryQuery = event.target.value; const start = event.target.selectionStart; renderLibrary(); const next = document.getElementById('library-search'); next.focus(); next.setSelectionRange(start, start); });
}

function renderDeckDetail(deckId) {
  const deck = getDeck(deckId);
  if (!deck) { selectedDeckId = null; renderLibrary(); return; }
  const cards = allCards.filter((card) => card.deckId === deckId);
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">${esc(deck.subject)}</div><h1>${esc(deck.chapter)}</h1><p class="subtitle">${cards.length} flashcard(s) dans ce chapitre.</p></div><button class="ghost-button" data-action="back-library">← Retour</button></div>
    <div class="form-actions" style="margin-bottom:18px"><button class="primary-button" data-action="add-to-deck" data-id="${esc(deckId)}">＋ Ajouter une carte</button><button class="secondary-button" data-action="review-deck" data-id="${esc(deckId)}">Réviser ce chapitre</button></div>
    ${cards.length ? cards.map((card) => `<div class="library-deck"><div class="library-deck-top"><div class="deck-info"><strong>${esc(card.question.slice(0, 105))}${card.question.length > 105 ? '…' : ''}</strong><small>${card.repetitions || 0} réussite(s) · prochaine révision : ${dateLabel(card.dueAt)}</small></div><div class="mini-actions"><button class="mini-button" title="Modifier" data-action="edit-card" data-id="${esc(card.id)}">✎</button><button class="mini-button" title="Supprimer" data-action="delete-card" data-id="${esc(card.id)}">×</button></div></div></div>`).join('') : `<div class="empty-state"><div class="empty-icon">＋</div><h3>Ce chapitre est vide.</h3><p>Ajoute ta première question et sa réponse.</p></div>`}`;
}

function renderCreate() {
  const edit = editingCardId ? allCards.find((card) => card.id === editingCardId) : null;
  const deck = edit ? getDeck(edit.deckId) : null;
  const selectedDeck = allDecks.find((item) => item.id === selectedDeckId) || null;
  const modeButtons = `<div class="segmented"><button type="button" class="${createMode === 'manual' ? 'active' : ''}" data-action="create-mode" data-mode="manual">Manuel</button><button type="button" class="${createMode === 'bulk' ? 'active' : ''}" data-action="create-mode" data-mode="bulk">Import texte / IA</button></div>`;
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">CONSTRUIRE SA MÉMOIRE</div><h1>${edit ? 'Modifier une carte.' : 'Créer des cartes.'}</h1><p class="subtitle">Une bonne flashcard teste une seule idée à la fois.</p></div></div>
    ${edit ? '' : modeButtons}
    ${createMode === 'manual' || edit ? renderManualForm(edit, deck, selectedDeck) : renderBulkForm(selectedDeck)}
  `;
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
    <div class="field"><label for="question">Question</label><textarea id="question" name="question" required placeholder="Écris une question précise…">${esc(edit?.question || '')}</textarea></div>
    <div class="field"><label for="question-media">Médias de la question</label><input class="file-input" id="question-media" name="questionMedia" type="file" accept="image/*,audio/*,video/*" multiple><small>Photos, sons ou vidéos depuis ton iPhone. 60 Mo maximum par fichier.</small></div>
    <div class="field"><label for="question-links">Liens de la question (facultatif)</label><input id="question-links" name="questionLinks" placeholder="https://… (un lien par ligne)" value="${esc((edit?.questionLinks || []).join('\n'))}"></div>
    <hr class="separator">
    <div class="field"><label for="answer">Réponse</label><textarea id="answer" name="answer" required placeholder="Écris la réponse à mémoriser…">${esc(edit?.answer || '')}</textarea></div>
    <div class="field"><label for="answer-media">Médias de la réponse</label><input class="file-input" id="answer-media" name="answerMedia" type="file" accept="image/*,audio/*,video/*" multiple><small>Tu peux joindre plusieurs fichiers.</small></div>
    <div class="field"><label for="answer-links">Liens de la réponse (facultatif)</label><input id="answer-links" name="answerLinks" placeholder="https://… (un lien par ligne)" value="${esc((edit?.answerLinks || []).join('\n'))}"></div>
    <div class="field"><label for="tags">Tags (facultatif)</label><input id="tags" name="tags" placeholder="Définition ; formule ; dates" value="${esc((edit?.tags || []).join('; '))}"></div>
    ${formActions}
    ${edit ? '<p class="inline-note" style="margin-top:12px">Les fichiers déjà attachés sont conservés. Les nouveaux fichiers seront ajoutés aux existants.</p>' : ''}
  </form>
  ${edit ? '' : `<div class="section"><div class="format-box"><strong style="font-size:11px">Créer automatiquement avec l'IA</strong><p class="inline-note" style="margin:7px 0 0">Colle un lot de flashcards générées à partir de ton cours, sans les saisir une par une.</p><button class="section-link" style="padding:9px 0 0" data-action="create-mode" data-mode="bulk">Utiliser l'import texte →</button></div></div>`}`;
}

function renderBulkForm(selectedDeck) {
  const subject = selectedDeck?.subject || createBatch.subject || '';
  const chapter = selectedDeck?.chapter || createBatch.chapter || '';
  const example = `#FLASHCARDS:2\n#SUBJECT: Physique-chimie\n#CHAPTER: Les ondes\n##CARD\nQ: Qu'est-ce qu'une onde mécanique ?\nA: La propagation d'une perturbation dans un milieu matériel, sans transport global de matière.\nTAGS: définition; cours\n##CARD\nQ: ...\nA: ...`;
  const prefill = subject || chapter ? `#FLASHCARDS:2\n#SUBJECT: ${subject || 'Matière'}\n#CHAPTER: ${chapter || 'Chapitre'}\n\n` : '';
  return `<form id="bulk-card-form" class="form-card">
    <div class="field"><label for="bulk-text">Flashcards au format FLASH v2</label><textarea class="large" id="bulk-text" name="bulkText" required placeholder="${esc(example)}">${esc(prefill)}</textarea><small>Colle ici la sortie de ton IA. Les champs Q et A peuvent contenir plusieurs lignes.</small></div>
    <div class="format-box"><div style="display:flex;align-items:center;justify-content:space-between;gap:9px"><strong style="font-size:11px">Format standard FLASH v2</strong><button class="section-link" type="button" data-action="copy-format">Copier le prompt IA</button></div><pre>#FLASHCARDS:2
#SUBJECT: Matière
#CHAPTER: Chapitre
##CARD
Q: Question
A: Réponse
TAGS: tag1; tag2
##CARD
Q: Autre question
A: Autre réponse</pre></div>
    <div class="notice"><span>ⓘ</span><span>La matière et le chapitre suffisent : toutes les cartes correspondantes sont regroupées automatiquement. Les médias se joignent ensuite depuis l'éditeur manuel.</span></div>
    <div class="form-actions"><button class="primary-button" type="submit">Importer les flashcards</button><button class="secondary-button" type="button" data-action="show-manual">Créer manuellement</button></div>
  </form>
  <section class="section"><div class="section-head"><h2>Comment utiliser l'IA ?</h2></div><div class="form-card"><p class="inline-note">1. Copie le prompt FLASH v2 avec le bouton ci-dessus.</p><p class="inline-note">2. Colle-le dans ChatGPT, puis ajoute ton cours à la fin.</p><p class="inline-note">3. Demande à l'IA de respecter exactement le format.</p><p class="inline-note" style="margin-bottom:0">4. Copie le résultat complet et colle-le ici.</p></div></section>`;
}

function parseFlashText(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const metadata = { subject: '', chapter: '' };
  const cards = [];
  let current = null;
  let field = null;
  const startCard = () => { if (current && current.question.trim() && current.answer.trim()) cards.push(current); current = { question: '', answer: '', tags: [] }; field = null; };
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      if (current && field && (field === 'question' || field === 'answer')) current[field] += '\n';
      continue;
    }
    let match;
    if ((match = trimmed.match(/^#SUBJECT\s*:\s*(.*)$/i))) { metadata.subject = match[1].trim(); field = null; continue; }
    if ((match = trimmed.match(/^#CHAPTER\s*:\s*(.*)$/i))) { metadata.chapter = match[1].trim(); field = null; continue; }
    // #DECK is intentionally ignored for compatibility with old FLASH v1 exports.
    if (/^#DECK\s*:/i.test(trimmed)) { field = null; continue; }
    if (/^(##CARD|---CARD---)$/i.test(trimmed)) { startCard(); continue; }
    if (!current) {
      if ((match = trimmed.match(/^Q\s*:\s*(.*)$/i))) { startCard(); current.question = match[1]; field = 'question'; }
      continue;
    }
    if ((match = trimmed.match(/^Q\s*:\s*(.*)$/i))) { current.question = match[1]; field = 'question'; continue; }
    if ((match = trimmed.match(/^A\s*:\s*(.*)$/i))) { current.answer = match[1]; field = 'answer'; continue; }
    if ((match = trimmed.match(/^TAGS?\s*:\s*(.*)$/i))) { current.tags = match[1].split(/[;,]/).map((tag) => tag.trim()).filter(Boolean); field = null; continue; }
    if (field) current[field] += (current[field] ? '\n' : '') + line;
  }
  if (current && current.question.trim() && current.answer.trim()) cards.push(current);
  return { metadata, cards };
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
      const card = {
        ...(previous || {}),
        id: previous?.id || uid(), deckId: deck.id, question, answer,
        questionMedia: [...(previous?.questionMedia || []), ...newQuestionMedia],
        answerMedia: [...(previous?.answerMedia || []), ...newAnswerMedia],
        questionLinks: linkArray(form.get('questionLinks')),
        answerLinks: linkArray(form.get('answerLinks')),
        tags: parseTags(form.get('tags')),
        createdAt: previous?.createdAt || Date.now(),
        dueAt: previous?.dueAt ?? Date.now(), interval: previous?.interval || 0,
        easeFactor: previous?.easeFactor || 2.5, repetitions: previous?.repetitions || 0,
        lapses: previous?.lapses || 0, totalReviews: previous?.totalReviews || 0,
        lastReviewedAt: previous?.lastReviewedAt || null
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
        editingCardId = null;
        view = 'library';
        renderDeckDetail(deck.id);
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
    if (!parsed.cards.length) return showToast('Aucune carte valide trouvée. Vérifie les lignes Q: et A:.');
    try {
      const metadata = parsed.metadata;
      const subject = metadata.subject || 'Matière à classer';
      const chapter = metadata.chapter || 'Chapitre à classer';
      const deck = await findOrCreateDeck(subject, chapter);
      for (const parsedCard of parsed.cards) {
        await dbPut('cards', {
          id: uid(), deckId: deck.id, question: parsedCard.question.trim(), answer: parsedCard.answer.trim(),
          questionMedia: [], answerMedia: [], questionLinks: [], answerLinks: [], tags: parsedCard.tags,
          createdAt: Date.now(), dueAt: Date.now(), interval: 0, easeFactor: 2.5, repetitions: 0,
          lapses: 0, totalReviews: 0, lastReviewedAt: null
        });
      }
      await refreshData();
      selectedDeckId = deck.id; view = 'library'; renderDeckDetail(deck.id);
      showToast(`${parsed.cards.length} flashcard(s) importée(s) et enregistrée(s) sur cet iPhone.`);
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

async function renderSettings() {
  const total = allCards.length;
  const due = getDueCards().length;
  const totalReviews = allCards.reduce((sum, card) => sum + (card.totalReviews || 0), 0);
  const mastered = allCards.filter((card) => (card.interval || 0) >= 21 && (card.repetitions || 0) >= 4).length;
  const learning = allCards.filter((card) => (card.repetitions || 0) > 0 && !((card.interval || 0) >= 21 && (card.repetitions || 0) >= 4)).length;
  const newCards = allCards.filter((card) => !(card.repetitions || 0)).length;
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

  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">CONFIGURATION</div><h1>Paramètres.</h1><p class="subtitle">Progression, stockage local et sauvegardes.</p></div></div>
    <section class="section settings-section"><div class="section-head"><h2>Statistiques</h2></div>
      <div class="stat-grid"><div class="stat-card"><div class="stat-value">${total}</div><div class="stat-label">Cartes au total</div></div><div class="stat-card"><div class="stat-value">${totalReviews}</div><div class="stat-label">Révisions cumulées</div></div><div class="stat-card"><div class="stat-value">${reviewedToday}</div><div class="stat-label">Révisées aujourd'hui</div></div></div>
      <div class="form-card"><div class="stats-row"><strong>À réviser maintenant</strong><b style="color:var(--blue)">${due}</b></div><div class="stats-row"><span>Nouvelles cartes</span><strong>${newCards}</strong></div><div class="stats-row"><span>En cours d'apprentissage</span><strong>${learning}</strong></div><div class="stats-row" style="border:0"><span>Bien maîtrisées</span><strong style="color:var(--green)">${mastered}</strong></div><div class="progress-track"><div class="progress-fill" style="width:${total ? Math.round(mastered / total * 100) : 0}%"></div></div></div>
    </section>
    <section class="section settings-section"><div class="section-head"><h2>Stockage sur cet iPhone</h2><span class="storage-status ${dbCheck ? 'ok' : 'bad'}">${dbCheck ? 'Vérifié' : 'À vérifier'}</span></div>
      <div class="form-card"><div class="stats-row"><span>Base de données locale</span><strong>${dbCheck ? 'IndexedDB actif' : 'Indisponible'}</strong></div><div class="stats-row"><span>Cartes enregistrées</span><strong>${total}</strong></div><div class="stats-row"><span>Fichiers médias</span><strong>${media.length} · ${formatBytes(mediaBytes)}</strong></div><div class="stats-row"><span>Stockage navigateur utilisé</span><strong>${browserUsage}</strong></div><div class="stats-row" style="border:0"><span>Protection contre l'éviction</span><strong>${esc(persistedText)}</strong></div>
      <p class="inline-note">Chaque carte est enregistrée dans IndexedDB, le stockage local de Safari pour cette application. Le test ci-dessus écrit une donnée temporaire puis la relit depuis la base locale. Aucune carte ni aucun média n'est envoyé à un serveur. iOS garde toutefois le contrôle du stockage du navigateur : une suppression des données Safari ou du site peut effacer les cartes. Une sauvegarde reste indispensable.</p>
      <div class="form-actions"><button class="secondary-button" data-action="verify-storage">Vérifier le stockage</button></div></div>
    </section>
    <section class="section settings-section"><div class="section-head"><h2>Sauvegardes</h2></div><div class="form-card"><p class="inline-note">La sauvegarde inclut les cartes, leur progression et les fichiers audio, images et vidéos. Conserve le fichier exporté dans l'app Fichiers ou sur un autre support.</p><div class="form-actions" style="margin-top:15px"><button class="primary-button" data-action="export-backup">Exporter ma sauvegarde</button><button class="secondary-button" data-action="import-backup">Importer une sauvegarde</button></div></div></section>
    <section class="section settings-section"><div class="section-head"><h2>À propos</h2></div><div class="form-card"><div class="stats-row"><span>Version</span><strong>FLASH 2.0</strong></div><div class="stats-row"><span>Algorithme</span><strong>SM-2 simplifié</strong></div><div class="stats-row"><span>Mode hors ligne</span><strong style="color:var(--green)">Disponible après installation</strong></div><div class="stats-row" style="border:0"><span>Serveur de données</span><strong>Aucun</strong></div></div></section>
    <section class="section"><button class="danger-button" data-action="erase-all">Supprimer toutes mes données</button></section>`;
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
    const backup = { format: 'FLASH_BACKUP', version: 1, exportedAt: new Date().toISOString(), decks: allDecks, cards };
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
  if (backup.format !== 'FLASH_BACKUP' || backup.version !== 1 || !Array.isArray(backup.decks) || !Array.isArray(backup.cards)) throw new Error('Ce fichier ne semble pas être une sauvegarde FLASH valide.');
  if (!confirm(`Importer ${backup.cards.length} cartes et ${backup.decks.length} chapitres ? Les éléments portant le même identifiant seront remplacés.`)) return;
  for (const deck of backup.decks) await dbPut('decks', deck);
  for (const source of backup.cards) {
    const card = { ...source };
    for (const key of ['questionMedia', 'answerMedia']) {
      card[key] = await Promise.all((source[key] || []).map(async (media) => ({ id: media.id || uid(), name: media.name, type: media.type, size: media.size, blob: base64ToBlob(media.base64 || '', media.type) })));
    }
    await dbPut('cards', card);
  }
  await refreshData();
  view = 'home'; render();
  showToast('Sauvegarde restaurée avec succès.');
}

function startEditCard(cardId) {
  editingCardId = cardId;
  createMode = 'manual';
  view = 'create';
  render();
}

async function deleteCard(cardId) {
  if (!confirm('Supprimer définitivement cette flashcard ?')) return;
  await dbDelete('cards', cardId);
  await refreshData();
  if (selectedDeckId) renderDeckDetail(selectedDeckId); else renderLibrary();
  showToast('Flashcard supprimée.');
}

async function deleteDeck(deckId) {
  const deck = getDeck(deckId);
  if (!deck) return;
  const cards = allCards.filter((card) => card.deckId === deckId);
  if (!confirm(`Supprimer le chapitre « ${deck.subject} · ${deck.chapter} » et ses ${cards.length} carte(s) ? Cette action est définitive.`)) return;
  for (const card of cards) await dbDelete('cards', card.id);
  await dbDelete('decks', deckId);
  await refreshData();
  selectedDeckId = null; renderLibrary();
  showToast('Chapitre supprimé.');
}

async function reviewSpecificDeck(deckId) {
  const deckCards = allCards.filter((card) => card.deckId === deckId && (card.dueAt || 0) <= Date.now()).sort((a, b) => a.dueAt - b.dueAt);
  if (!deckCards.length) return showToast('Aucune carte de ce chapitre n’est due maintenant.');
  window.__flashReviewFilter = new Set(deckCards.map((card) => card.id));
  reviewSession = { reviewed: 0, total: deckCards.length };
  view = 'review'; reviewRevealed = false; renderReview();
  document.querySelectorAll('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.view === 'review'));
}

async function eraseAll() {
  if (!confirm('Effacer toutes les cartes, tous les chapitres et tous les médias enregistrés sur cet iPhone ?')) return;
  if (!confirm('Dernière confirmation : cette suppression ne peut pas être annulée. As-tu une sauvegarde ?')) return;
  const database = await openDB();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(['cards', 'decks', 'settings'], 'readwrite');
    transaction.objectStore('cards').clear(); transaction.objectStore('decks').clear(); transaction.objectStore('settings').clear();
    transaction.oncomplete = resolve; transaction.onerror = () => reject(transaction.error);
  });
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls.clear();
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

main.addEventListener('click', async (event) => {
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) { setView(viewButton.dataset.view); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  try {
    if (action === 'start-review') { window.__flashReviewFilter = null; reviewRevealed = false; setView('review'); }
    else if (action === 'reveal') { reviewRevealed = true; renderReview(); }
    else if (action === 'rate') { await rateCurrentCard(button.dataset.rating); }
    else if (action === 'create-mode') { createMode = button.dataset.mode; editingCardId = null; renderCreate(); }
    else if (action === 'show-manual') { createMode = 'manual'; renderCreate(); }
    else if (action === 'cancel-edit') { editingCardId = null; selectedDeckId = null; view = 'library'; render(); }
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
  } catch (error) { showToast(error.message || 'Une erreur est survenue.'); }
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

async function init() {
  try {
    await refreshData();
    updateConnectionState();
    render();
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker non enregistré :', error));
    }
    if (navigator.storage?.persist) {
      try { storagePersisted = await navigator.storage.persist(); } catch { storagePersisted = false; }
    }
  } catch (error) {
    main.innerHTML = `<div class="empty-state"><h3>Impossible de démarrer FLASH.</h3><p>${esc(error.message || 'La base de données locale n’est pas accessible.')}</p><p>Essaie de fermer puis rouvrir l’application.</p></div>`;
  }
}

init();
