/* FLASH — application de flashcards locale. Aucune donnée n'est envoyée sur un serveur. */
'use strict';

const DB_NAME = 'flash-local-v5';
const DB_VERSION = 2;
const MAX_FILE_BYTES = 60 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;
const PROMPT_IA = `Tu es un professeur expert de Terminale générale, spécialités mathématiques et physique-chimie, et un concepteur exigeant de flashcards pour la mémorisation active.

MISSION : transforme le ou les documents fournis en flashcards adaptées EXACTEMENT à la demande de l'élève. L'élève peut demander de traiter tout le cours ou seulement une partie (section, sous-partie, notions, propriétés, démonstrations, exercices, exemples). Respecte strictement le périmètre demandé : ne synthétise pas les parties explicitement exclues. Si la demande est ciblée, utilise le reste du cours uniquement comme contexte pour comprendre, sans créer de cartes hors périmètre.

LIBERTÉ PÉDAGOGIQUE :
- Tu peux produire une synthèse structurée en plusieurs cartes, des cartes de définitions, propriétés, théorèmes, méthodes, démonstrations, pièges, unités, interprétations physiques et exercices d'application.
- Si l'élève demande des exercices, reprends ceux du cours quand ils sont pertinents ou crée des exercices très proches du niveau et des méthodes du cours. Donne un énoncé autonome et une correction détaillée mais concise, avec les étapes de raisonnement et les résultats.
- Transforme les propriétés en questions de rappel (énoncé, conditions d'application, conséquences, cas limites, méthode d'utilisation), pas seulement en phrases à apprendre.
- Distingue clairement une formule, la signification de ses variables, ses unités et les conditions dans lesquelles elle s'applique.
- Adapte le nombre de cartes à la densité du contenu : exhaustif sans répétitions inutiles. Une carte = une connaissance ou une étape de raisonnement principale.
- Ne complète jamais une information manquante par une invention. Signale dans une carte les ambiguïtés ou données absentes si elles empêchent une réponse fiable.

MATHÉMATIQUES ET PHYSIQUE :
- Préserve rigoureusement les notations et les symboles. Utilise LaTeX pour les expressions : \\( ... \\) en ligne et \\[ ... \\] pour une formule isolée.
- Utilise les lettres grecques (\\alpha, \\beta, \\Delta, \\lambda, \\mu, \\omega, \\theta, etc.), indices (u_n, x_0), exposants (e^x, 10^{-3}), vecteurs (\\vec{F}, \\overrightarrow{AB}), dérivées, fractions (\\frac{a}{b}), racines (\\sqrt{x}), sommes (\\sum), limites (\\lim), intégrales (\\int), probabilités, ensembles et unités SI lorsque cela convient.
- Écris les suites avec leurs indices et leur mode de définition (explicite ou récurrent), les fonctions avec leurs domaines, et les vecteurs avec une notation cohérente.
- Écris les formules dans le même langage LaTeX que le clavier de saisie FLASH : indices avec _{...}, exposants avec ^{...}, produits d'unités avec \\cdot, puissances d'unités avec ^{-1}, ^{-2}, etc. Exemples : \\(u_{n+1}\\), \\(\\overline{\\mathbb{Z}}\\), \\(\\mathrm{m}\\cdot\\mathrm{s}^{-2}\\). N'utilise pas de caractères Unicode en exposant/indice quand une notation LaTeX structurée est nécessaire. Le rendu doit être copiable directement dans les champs Question/Réponse FLASH. Vérifie les parenthèses, indices, signes, puissances et unités.

STRUCTURE DES CARTES : question claire, autonome et précise ; réponse exacte et suffisamment complète pour être comprise sans le cours ; ajoute les étapes d'un calcul lorsque c'est un exercice. Évite les questions trop vagues, les réponses d'un seul mot sans contexte et les cartes qui mélangent plusieurs notions indépendantes.

FORMAT DE SORTIE OBLIGATOIRE : réponds UNIQUEMENT avec le format FLASH ci-dessous, sans introduction, conclusion, Markdown, tableau ni bloc de code. Les champs Q et A peuvent contenir du LaTeX et plusieurs lignes. Répète #SUBJECT et #CHAPTER à chaque changement de groupe. N'ajoute aucun commentaire en dehors des cartes.

#FLASHCARDS:4
#SUBJECT: Mathématiques
#CHAPTER: Suites numériques
##CARD
Q: Comment définir une suite par récurrence ?
A: Une suite définie par récurrence est donnée par un terme initial et une relation, par exemple \\(u_0=2\\) et \\(u_{n+1}=u_n+3\\).
TAGS: définition; méthode
##CARD
Q: Exercice — On définit \\(u_0=2\\) et \\(u_{n+1}=u_n+3\\). Calculer \\(u_1\\) et \\(u_2\\).
A: \\(u_1=2+3=5\\), puis \\(u_2=5+3=8\\). On applique la relation de récurrence successivement.
TAGS: exercice; suites

#SUBJECT: Physique-chimie
#CHAPTER: Ondes
##CARD
Q: Quelle relation relie la célérité \\(v\\), la longueur d'onde \\(\\lambda\\) et la période \\(T\\) ?
A: \\(v=\\frac{\\lambda}{T}=\\lambda f\\), avec \\(v\\) en m·s⁻¹, \\(\\lambda\\) en m, \\(T\\) en s et \\(f\\) en Hz.
TAGS: formule; unités

RÈGLE DE CLASSEMENT : utilise les matières et chapitres présents dans le cours ; si le document ne permet pas de les identifier, choisis des intitulés explicites et cohérents. Le texte de la demande de l'élève prime sur l'exemple ci-dessus.

DEMANDE DE L'ÉLÈVE ET COURS :
[COLLE ICI TA DEMANDE, PUIS TON COURS COMPLET]`;

let dbPromise;
let allCards = [];
let allDecks = [];
let allReviewLogs = [];
let view = 'home';
let reviewRevealed = false;
let editingCardId = null;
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
let reviewStartedAt = 0;
let reviewStartedCardId = null;
let whiteStartedAt = 0;
let whiteStartedCardId = null;
const FSRS_FUZZ_ENABLED = true;
const FSRS_WEIGHTS = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
const FSRS_DECAY = FSRS_WEIGHTS[20];
const FSRS_FACTOR = Math.pow(0.9, -1 / FSRS_DECAY) - 1;
const FSRS_TARGET_RETENTION = 0.90;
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
      if (!database.objectStoreNames.contains('reviewLogs')) {
        const logs = database.createObjectStore('reviewLogs', { keyPath: 'id' });
        logs.createIndex('byCard', 'c', { unique: false });
        logs.createIndex('byReviewedAt', 't', { unique: false });
      }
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

// Card state and its review event are committed atomically. Compact field names
// keep the append-only history small while preserving the data needed for replay.
async function saveReviewAtomically(card, log) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['cards', 'reviewLogs'], 'readwrite');
    transaction.objectStore('cards').put(card);
    transaction.objectStore('reviewLogs').put(log);
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('Échec de l’enregistrement de la révision.'));
    transaction.onabort = () => reject(transaction.error || new Error('Révision annulée : données non enregistrées.'));
  });
}

async function refreshData() {
  let [cards, decks, logs] = await Promise.all([dbGetAll('cards'), dbGetAll('decks'), dbGetAll('reviewLogs')]);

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
  allReviewLogs = logs;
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

function getDueCards(now = Date.now()) {
  const filter = window.__flashReviewFilter;
  const byId = new Map();
  for (const card of allCards) {
    if ((card.dueAt || 0) <= now && (!filter || filter.has(card.id))) byId.set(card.id, card);
  }

  // DS: progressive preparation, without a daily ceiling. This adds only the
  // portion planned for today; the student can still start a white review of
  // the complete DS scope at any time.
  const todayStart = localDayStart(now);
  const upcoming = [...examPlans]
    .filter(plan => plan.date && new Date(`${plan.date}T23:59:59`).getTime() >= now)
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const plan of upcoming) {
    const scoped = scopeCards(plan.scopes || []);
    if (!scoped.length) continue;
    const daysLeft = Math.max(1, Math.ceil((new Date(`${plan.date}T23:59:59`).getTime() - now) / DAY));
    const alreadyCoveredToday = scoped.filter(card => (card.lastReviewedAt || 0) >= todayStart || byId.has(card.id)).length;
    const dailyTarget = Math.ceil(scoped.length / daysLeft);
    const needed = Math.max(0, dailyTarget - alreadyCoveredToday);
    const candidates = scoped
      .filter(card => !byId.has(card.id) && (card.dueAt || 0) > now && (card.lastReviewedAt || 0) < todayStart)
      .sort((a, b) => {
        const priority = card => (Number(card.fsrsDifficulty || 5) * 2) + (Number(card.lapses || 0) * 1.5) - Math.log1p(Number(card.fsrsStability || 0.3));
        return priority(b) - priority(a) || (a.dueAt || 0) - (b.dueAt || 0);
      });
    for (const card of candidates.slice(0, needed)) byId.set(card.id, card);
  }

  return [...byId.values()].sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0));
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
  if (nextView !== 'review') window.__flashReviewFilter = null;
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

const TEX_SYMBOLS = {
  alpha:'α', beta:'β', gamma:'γ', Gamma:'Γ', delta:'δ', Delta:'Δ', epsilon:'ε', varepsilon:'ϵ', zeta:'ζ', eta:'η', theta:'θ', Theta:'Θ', iota:'ι', kappa:'κ', lambda:'λ', Lambda:'Λ', mu:'μ', nu:'ν', xi:'ξ', Xi:'Ξ', pi:'π', Pi:'Π', rho:'ρ', sigma:'σ', Sigma:'Σ', tau:'τ', upsilon:'υ', Upsilon:'Υ', phi:'φ', varphi:'ϕ', Phi:'Φ', chi:'χ', psi:'ψ', Psi:'Ψ', omega:'ω', Omega:'Ω',
  infty:'∞', times:'×', cdot:'·', cdotp:'·', div:'÷', pm:'±', mp:'∓', le:'≤', leq:'≤', ge:'≥', geq:'≥', neq:'≠', approx:'≈', equiv:'≡', propto:'∝', to:'→', rightarrow:'→', Rightarrow:'⇒', leftarrow:'←', Leftarrow:'⇐', leftrightarrow:'↔', Leftrightarrow:'⇔', implies:'⇒', iff:'⇔', in:'∈', notin:'∉', subset:'⊂', subseteq:'⊆', cup:'∪', cap:'∩', emptyset:'∅', forall:'∀', exists:'∃', partial:'∂', nabla:'∇', sum:'∑', prod:'∏', int:'∫', lim:'lim', sin:'sin', cos:'cos', tan:'tan', ln:'ln', log:'log', exp:'exp', max:'max', min:'min', perp:'⊥', parallel:'∥', angle:'∠', degree:'°', circ:'∘', land:'∧', lor:'∨', neg:'¬', dots:'…', cdots:'⋯',
};
function mathML(tex) {
  const src=String(tex).trim(); let i=0;
  const escMath = x => String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  function group(){ if(src[i]==='{'){i++;const v=sequence(true);if(src[i]==='}')i++;return v;}return atom(); }
  function atom(){
    if(i>=src.length)return '<mi></mi>';
    if(src[i]==='\\'){
      i++;let name='';while(i<src.length && /[A-Za-z]/.test(src[i]))name+=src[i++];
      if(!name){const c=src[i++]||'';return `<mo>${escMath(c)}</mo>`;}
      if(name==='frac'){const a=group(),b=group();return `<mfrac>${a}${b}</mfrac>`;}
      if(name==='sqrt'){if(src[i]==='['){i++;let index='';while(i<src.length&&src[i]!==']')index+=src[i++];if(src[i]===']')i++;return `<mroot>${group()}<mn>${escMath(index)}</mn></mroot>`;}return `<msqrt>${group()}</msqrt>`;}
      if(name==='vec'||name==='overrightarrow'||name==='widehat'||name==='hat'||name==='bar'||name==='overline'||name==='dot'||name==='ddot'){const v=group();const accent=({vec:'→',overrightarrow:'→',widehat:'ˆ',hat:'ˆ',bar:'¯',overline:'¯',dot:'˙',ddot:'¨'})[name];return `<mover accent="true">${v}<mo>${accent}</mo></mover>`;}
      if(name==='text'||name==='mathrm'||name==='mathbf'||name==='mathbb'||name==='mathcal'||name==='operatorname'){
        const v=group(); if(name==='text')return v.replace(/<mi>/g,'<mtext>').replace(/<\/mi>/g,'</mtext>');
        const variant=({mathrm:'normal',mathbf:'bold',mathbb:'double-struck',mathcal:'script',operatorname:'normal'})[name];return `<mstyle mathvariant="${variant}">${v}</mstyle>`;
      }
      if(name==='left'||name==='right'){return atom();}
      if(name==='quad'||name==='qquad'){return '<mspace width="1em"/>';}
      if(name===',')return '<mspace width="0.2em"/>';
      if(name===';')return '<mspace width="0.35em"/>';
      if(name==='!')return '<mspace width="-0.15em"/>';
      if(name===' ')return '<mspace width="0.3em"/>';
      const val=TEX_SYMBOLS[name]; if(val){const tag=/^(sin|cos|tan|ln|log|exp|max|min|lim)$/.test(name)?'mi':'mo';return `<${tag}>${escMath(val)}</${tag}>`;}
      return `<mi>${escMath(name)}</mi>`;
    }
    const c=src[i++];
    if(c==='{') {i--;return group();}
    if(/[0-9]/.test(c)){let n=c;while(i<src.length&&/[0-9.,]/.test(src[i]))n+=src[i++];return `<mn>${escMath(n)}</mn>`;}
    if(/[A-Za-z]/.test(c))return `<mi>${escMath(c)}</mi>`;
    if(c===' ' )return '<mspace width="0.25em"/>';
    return `<mo>${escMath(c)}</mo>`;
  }
  function sequence(stop=false){let out='';while(i<src.length && !(stop&&src[i]==='}')){
    let base=atom(); let sub='',sup='';
    while(i<src.length && (src[i]==='_'||src[i]==='^')){const op=src[i++],v=group();if(op==='_')sub=v;else sup=v;}
    if(sub&&sup)base=`<msubsup>${base}${sub}${sup}</msubsup>`;else if(sub)base=`<msub>${base}${sub}</msub>`;else if(sup)base=`<msup>${base}${sup}</msup>`;
    out+=base;
  }return `<mrow>${out}</mrow>`;}
  try {const body=sequence();return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="inline">${body}</math>`;} catch {return `<span class="math-fallback">${escMath(tex)}</span>`;}
}
function renderRichText(value){
  const text=String(value??''); const parts=[]; const pattern=/\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g; let last=0,m;
  while((m=pattern.exec(text))){parts.push(esc(text.slice(last,m.index)).replace(/\n/g,'<br>'));const expr=m[1]??m[2]??m[3]??m[4];const block=!!(m[1]||m[3]);const html=mathML(expr);parts.push(block?`<div class="math-block">${html.replace('display="inline"','display="block"')}</div>`:`<span class="math-inline">${html}</span>`);last=pattern.lastIndex;}
  parts.push(esc(text.slice(last)).replace(/\n/g,'<br>'));return parts.join('');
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
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">TON ESPACE DE RÉVISION</div><h1>FLASH.</h1><p class="subtitle">${esc(fullDateLabel())}${esc(exam)}</p></div></div>
    <section class="hero-card hero-card-large" role="button" tabindex="0" data-action="start-review"><div class="hero-top"><span class="hero-label">Pile du moment</span><span class="hero-date">Toutes matières confondues</span></div>
    <div class="hero-number">${due.length}</div><div class="hero-caption">${due.length===1?'carte à réviser':'cartes à réviser'}</div>
    <div class="hero-footer"><span class="hero-meta">${allCards.length} cartes · ${allDecks.length} chapitres</span><button class="primary-button" data-action="start-review" ${due.length?'':'disabled'}>Commencer →</button></div></section>`;
}

function deckRowHTML(deck) {
  const cards = allCards.filter((card) => card.deckId === deck.id);
  const due = cards.filter((card) => (card.dueAt || 0) <= Date.now()).length;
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

function scopeLabel(scopes) {
  if (!scopes?.length) return 'Toutes les matières';
  return scopes.map(scope => {
    if (!scope.chapters?.length) return `${scope.subject} (matière entière)`;
    const names = scope.chapters.map(id => getDeck(id)?.chapter).filter(Boolean);
    return `${scope.subject} (${names.join(', ')})`;
  }).join(' · ');
}

function renderExamList() {
  const upcoming = examPlans.filter(plan => plan.date >= localDateInputValue());
  if (!upcoming.length) return `<div class="empty-exams"><p>Aucun DS à venir pour le moment.</p></div>`;
  return [...upcoming].sort((a,b)=>a.date.localeCompare(b.date)).map(plan => {
    const left = Math.ceil((new Date(`${plan.date}T23:59:59`).getTime() - Date.now()) / DAY);
    const status = left < 0 ? 'Passé' : left === 0 ? "Aujourd'hui" : `J-${left}`;
    return `<article class="exam-item"><div class="exam-item-date"><strong>${new Date(plan.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short'})}</strong><small>${status}</small></div><div class="exam-item-info"><strong>${esc(plan.title || 'Devoir surveillé')}</strong><small>${esc(scopeLabel(plan.scopes))}</small></div><div class="exam-item-actions"><button class="exam-review-button" data-action="review-exam" data-id="${esc(plan.id)}">Réviser tout</button><button class="mini-button exam-delete" data-action="delete-exam" data-id="${esc(plan.id)}" aria-label="Supprimer ce DS">×</button></div></article>`;
  }).join('');
}

function renderReview() {
  if (reviewSetup) {
    main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">RÉVISIONS</div><h1>Pile du moment.</h1><p class="subtitle">Toutes tes cartes disponibles, sans quota quotidien ni limite de session.</p></div></div>
    <section class="form-card exam-panel"><div class="section-head"><h2>Programmer un DS</h2><span class="eyebrow">ÉCHÉANCE</span></div>
      <div class="field exam-date-field"><label for="exam-date">Date du DS</label><input id="exam-date" type="date" min="${localDateInputValue()}" value=""></div>
      <div class="field"><label>Matières et chapitres concernés</label><p class="inline-note">Coche une matière pour tout inclure, ou sélectionne seulement certains chapitres. Tu peux combiner plusieurs matières. Ne rien cocher inclut toutes les matières.</p>${renderScopePicker('exam')}</div>
      <button class="primary-button" data-action="save-exam">Ajouter ce DS</button>
      <p class="inline-note">Chaque carte concernée est programmée en avance au fil des jours. Une même carte n'est pas ajoutée plusieurs fois le même jour au titre du DS.</p></section>
    <section class="section"><div class="section-head"><h2>DS à venir</h2><span class="eyebrow">SUIVI</span></div><div class="exam-list">${renderExamList()}</div></section>
    <section class="section"><h2>Révision espacée</h2><button class="hero-card review-launch" data-action="start-spaced"><strong>Commencer la pile du moment</strong><span>${getDueCards().length} cartes disponibles · aucune limite de révision</span></button></section>
    <section class="section"><h2>Révision blanche</h2><div class="form-card"><p class="inline-note">Choisis librement plusieurs matières et chapitres. Une matière cochée sans chapitre sélectionné inclut toute la matière ; ne rien cocher inclut toutes les matières. Les cartes ratées reviennent en fin de pile, sans modifier leur planification.</p>
      <div class="field"><label>Matières et chapitres</label>${renderScopePicker('white')}</div>
      <button class="primary-button" data-action="start-white">Lancer la révision blanche</button></div></section>`;
    return;
  }
  if(reviewMode==='white') return renderWhiteReview();
  const queue = reviewOrder.map(id => allCards.find(card=>card.id===id)).filter(Boolean);
  const card = queue[0] || null;
  if(!card){
    const remaining = getDueCards().length;
    main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">PILE DU MOMENT</div><h1>Pile du moment terminée.</h1><p class="subtitle">${reviewSession.reviewed} carte(s) travaillée(s).</p></div></div><div class="empty-state"><p>${remaining ? `${remaining} carte(s) sont encore disponibles.` : 'Tu as terminé toutes les cartes actuellement dues et prévues par tes DS.'}</p>${remaining?`<button class="primary-button" data-action="continue-spaced">Continuer les révisions →</button>`:''}<button class="secondary-button" data-action="review-setup">Retour aux révisions</button></div>`;
    return;
  }
  activeReviewCardId=card.id;
  if (reviewStartedCardId !== card.id) { reviewStartedCardId = card.id; reviewStartedAt = Date.now(); }
  const deck=getDeck(card.deckId);
  const total=reviewSession.total||queue.length;
  const recallEstimate = Number.isFinite(Number(card.fsrsStability)) && Number.isFinite(Number(card.fsrsDifficulty)) && card.lastReviewedAt
    ? `Rappel estimé : ${Math.round(fsrsRetrievability(card.fsrsStability, Math.max(0, Math.round((localDayStart(Date.now())-localDayStart(card.lastReviewedAt))/DAY)))*100)} %`
    : 'Première révision';
  main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">PILE DU MOMENT</div><h1>À toi de jouer.</h1><p class="subtitle">${esc(deck?deck.subject+' · '+deck.chapter:'')}</p></div><button class="ghost-button" data-action="review-setup">Quitter</button></div>
  <div class="review-progress"><span>${queue.length} dans cette session</span><div class="progress-track"><div class="progress-fill" style="width:${Math.round(100*(reviewSession.reviewed)/Math.max(1,total))}%"></div></div><span>${reviewSession.reviewed}/${total}</span></div>
  <div class="card-stack"><article class="flashcard"><div class="card-meta"><span class="card-tag">${esc(deck?deck.subject+' · '+deck.chapter:'')}</span><span>${esc(recallEstimate)}</span></div><div class="card-side-label">QUESTION</div>${cardSideHTML(card,'question')}${reviewRevealed?`<hr class="separator"><div class="card-side-label">RÉPONSE</div>${cardSideHTML(card,'answer')}`:''}</article></div>
  ${reviewRevealed?`<div class="rating-grid"><button class="rating-button again" data-action="rate" data-rating="again"><strong>Encore</strong><small>10 min</small></button><button class="rating-button hard" data-action="rate" data-rating="hard"><strong>Difficile</strong><small>${nextIntervalPreview(card,'hard')}</small></button><button class="rating-button good" data-action="rate" data-rating="good"><strong>Bien</strong><small>${nextIntervalPreview(card,'good')}</small></button><button class="rating-button easy" data-action="rate" data-rating="easy"><strong>Facile</strong><small>${nextIntervalPreview(card,'easy')}</small></button></div>`:`<button class="primary-button reveal-button" data-action="reveal">Afficher la réponse ↓</button>`}`;
}

function scopeCards(scopes){
  if(!scopes || scopes==='all' || (Array.isArray(scopes) && scopes.length===0)) return [...allCards];
  if(typeof scopes==='string'){
    if(scopes.startsWith('deck:')) return allCards.filter(card=>card.deckId===scopes.slice(5));
    if(scopes.startsWith('subject:')) return allCards.filter(card=>getDeck(card.deckId)?.subject===scopes.slice(8));
    return [...allCards];
  }
  return allCards.filter(card=>{
    const deck=getDeck(card.deckId); if(!deck) return false;
    return scopes.some(scope=>scope.subject===(deck.subject || 'Sans matière') && (!scope.chapters?.length || scope.chapters.includes(deck.id)));
  });
}
function shuffleCards(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

function startSpacedSession(cardsOverride = null) {
  reviewStartedCardId = null; reviewStartedAt = 0;
  const available = shuffleCards(cardsOverride || getDueCards());
  reviewOrder = available.map(card=>card.id);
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
  return [{id:uid(),date:oldPlan.date,title:'Devoir surveillé',scopes}];
}

function renderWhiteReview(){
 const card=allCards.find(c=>c.id===whiteSession.currentId);
 if(card && whiteStartedCardId !== card.id) { whiteStartedCardId = card.id; whiteStartedAt = Date.now(); }
 if(!card){const missed=[...new Set(whiteSession.failed)];main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">RÉVISION BLANCHE</div><h1>Session terminée.</h1><p class="subtitle">Aucune échéance ni aucun coefficient n'a été modifié.</p></div></div><div class="form-card"><div class="stats-row"><strong>Réponses tentées</strong><span>${whiteSession.attempted}</span></div><div class="stats-row"><strong>Cartes ratées au moins une fois</strong><span>${missed.length}</span></div>${missed.map(id=>{const c=allCards.find(x=>x.id===id);return c?`<p class="inline-note">• ${esc(c.question)}</p>`:''}).join('')}</div><button class="primary-button" data-action="review-setup">Retour</button>`;return;}
 const deck=getDeck(card.deckId);main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">RÉVISION BLANCHE</div><h1>Sans pression.</h1><p class="subtitle">${whiteSession.queue.length} cartes restantes</p></div><button class="ghost-button" data-action="review-setup">Quitter</button></div><div class="card-stack"><article class="flashcard"><div class="card-meta"><span class="card-tag">${esc(deck?deck.subject+' · '+deck.chapter:'')}</span><span>Entraînement</span></div><div class="card-side-label">QUESTION</div>${cardSideHTML(card,'question')}${reviewRevealed?`<hr class="separator"><div class="card-side-label">RÉPONSE</div>${cardSideHTML(card,'answer')}`:''}</article></div>${reviewRevealed?`<div class="rating-grid white-rating"><button class="rating-button again" data-action="white-fail"><strong>Pas réussi</strong><small>Revient en bas</small></button><button class="rating-button good" data-action="white-pass"><strong>Réussi</strong><small>Carte validée</small></button></div>`:`<button class="primary-button reveal-button" data-action="reveal">Afficher la réponse ↓</button>`}`;
}

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

function fsrsRetrievability(stability, elapsedDays) {
  const safeStability=Math.max(0.001,Number(stability)||0.3);
  return Math.pow(1 + FSRS_FACTOR * Math.max(0,elapsedDays) / safeStability, -FSRS_DECAY);
}

function fsrsNextState(card, rating, now=Date.now()) {
  const G = ({again:1,hard:2,good:3,easy:4})[rating];
  if(!G) throw new Error('Évaluation inconnue.');
  const w=FSRS_WEIGHTS;
  const hasState=Number.isFinite(Number(card.fsrsStability)) && Number.isFinite(Number(card.fsrsDifficulty));
  let stability, difficulty, retrievability=1;
  if(!hasState){
    stability=w[G-1];
    difficulty=clamp(w[4]-Math.exp(w[5]*(G-1))+1,1,10);
  } else {
    stability=Math.max(0.001,Number(card.fsrsStability));
    difficulty=clamp(Number(card.fsrsDifficulty),1,10);
    const elapsedDays = card.lastReviewedAt
      ? Math.max(0, Math.round((localDayStart(now)-localDayStart(card.lastReviewedAt))/DAY))
      : 1;
    const deltaDifficulty=-w[6]*(G-3);
    const intermediateDifficulty=difficulty+deltaDifficulty*(10-difficulty)/9;
    const targetDifficulty=w[4]-Math.exp(w[5]*(4-1))+1;
    const nextDifficulty=clamp(w[7]*targetDifficulty+(1-w[7])*intermediateDifficulty,1,10);

    if(elapsedDays===0){
      let multiplier=Math.pow(stability,-w[19])*Math.exp(w[17]*(G-3+w[18]));
      if(G>=2) multiplier=Math.max(multiplier,1);
      stability*=multiplier;
    } else {
      retrievability=fsrsRetrievability(stability,elapsedDays);
      if(G===1){
        const postLapse=w[11]*Math.pow(difficulty,-w[12])*(Math.pow(stability+1,w[13])-1)*Math.exp(w[14]*(1-retrievability));
        const shortTermCap=stability*Math.exp(-w[17]*w[18]);
        stability=Math.min(postLapse,shortTermCap);
      } else {
        const gradeFactor=G===2?w[15]:(G===4?w[16]:1);
        stability=stability*(1+(Math.exp(w[8])*(11-difficulty)*Math.pow(stability,-w[9])*(Math.exp(w[10]*(1-retrievability))-1)*gradeFactor));
      }
    }
    difficulty=nextDifficulty;
  }
  stability=clamp(Number.isFinite(stability)?stability:0.1,0.001,36500);
  return {stability,difficulty,retrievability,intervalDays:stability};
}

function stableHash(value) {
  let h = 2166136261;
  for (let i=0;i<String(value).length;i++) { h ^= String(value).charCodeAt(i); h = Math.imul(h,16777619); }
  return h >>> 0;
}

// Deterministic constrained fuzz inspired by Anki's interval fuzzing.
// It only applies to intervals >= 3 days and never schedules earlier than
// the previous interval when FSRS proposes an increase.
function applyIntervalFuzz(days, card, now=Date.now()) {
  const rounded = Math.max(1, Math.round(days));
  if (!FSRS_FUZZ_ENABLED || rounded < 3) return rounded;
  const previous = Math.max(0, Math.round(Number(card.interval) || 0));
  const min = Math.max(2, Math.round(rounded * 0.95 - 1), rounded > previous ? previous + 1 : 1);
  const max = Math.max(min, Math.round(rounded * 1.05 + 1));
  const seed = stableHash(`${card.id}|${rounded}`);
  return min + (seed % (max - min + 1));
}

function intervalLabel(days) {
  if(days<1) return `${Math.max(1,Math.round(days*24))} h`;
  if(days<30) return `${Math.max(1,Math.round(days))} j`;
  if(days<365) return `${Math.round(days/30)} mois`;
  return `${(days/365).toFixed(1).replace('.',',')} an(s)`;
}

function nextIntervalPreview(card, rating) {
  if(rating==='again') return '10 min';
  const next=fsrsNextState(card,rating);
  const days=(next.stability/FSRS_FACTOR)*(Math.pow(FSRS_TARGET_RETENTION,-1/FSRS_DECAY)-1);
  return intervalLabel(applyIntervalFuzz(days,card));
}

async function rateCurrentCard(rating) {
  const card = allCards.find(item=>item.id===activeReviewCardId);
  if (!card || !reviewOrder.includes(card.id)) return;
  const now=Date.now();
  const previous = { stability: Number(card.fsrsStability) || 0, difficulty: Number(card.fsrsDifficulty) || 0, dueAt: Number(card.dueAt) || 0, interval: Number(card.interval) || 0, lastReviewedAt: Number(card.lastReviewedAt) || 0 };
  const elapsedDays = previous.lastReviewedAt ? Math.max(0, (now - previous.lastReviewedAt) / DAY) : 0;
  const next=fsrsNextState(card,rating,now);
  card.fsrsStability=next.stability;
  card.fsrsDifficulty=next.difficulty;
  card.memoryModel='FSRS-6';
  card.lastReviewedAt=now;
  card.totalReviews=(card.totalReviews||0)+1;
  if(rating==='again'){
    card.lapses=(card.lapses||0)+1;
    card.repetitions=0;
    card.interval=0;
    card.dueAt=now+10*60*1000;
  } else {
    const intervalDays=(next.stability/FSRS_FACTOR)*(Math.pow(FSRS_TARGET_RETENTION,-1/FSRS_DECAY)-1);
    const wholeDays=applyIntervalFuzz(intervalDays,card,now);
    card.interval=wholeDays;
    card.repetitions=(card.repetitions||0)+1;
    card.dueAt=now+wholeDays*DAY;
  }
  // Compact append-only revlog schema: c=card, t=time, g=grade, e=elapsed
  // days, iv/du=interval/due before & after, s/d=stability/difficulty,
  // r=retrievability before answer, st=state, m=model version.
  const log = {
    id: uid(), c: card.id, t: now, k: 's',
    g: ({again:1,hard:2,good:3,easy:4})[rating],
    e: Number(elapsedDays.toFixed(5)), ms: Math.max(0, now - (reviewStartedAt || now)),
    late: previous.dueAt ? Number(Math.max(0, (now - previous.dueAt) / DAY).toFixed(5)) : 0,
    iv0: previous.interval, du0: previous.dueAt,
    s0: previous.stability, d0: previous.difficulty,
    s1: Number(next.stability.toFixed(6)), d1: Number(next.difficulty.toFixed(6)),
    r: Number(next.retrievability.toFixed(6)),
    du1: card.dueAt, iv1: card.interval,
    st0: previous.lastReviewedAt ? 'r' : 'n',
    st1: rating === 'again' ? 'l' : 'r',
    m: 'FSRS-6'
  };
  await saveReviewAtomically(card, log);
  reviewOrder=reviewOrder.filter(id=>id!==card.id);
  reviewStartedCardId = null; reviewStartedAt = 0;
  reviewSession.reviewed+=1;
  activeReviewCardId=reviewOrder[0]||null;
  await refreshData();
  reviewRevealed=false;
  renderReview();
  showToast(rating==='again'?'Carte à revoir dans 10 minutes.':`Prochaine révision : ${dateLabel(card.dueAt)}.`);
}

function renderLibrary(){
 if(selectedDeckId){renderDeckDetail(selectedDeckId);return;}
 const q=libraryQuery.trim().toLocaleLowerCase('fr');
 const decks=allDecks.filter(d=>!q||[d.subject,d.chapter].some(x=>String(x).toLocaleLowerCase('fr').includes(q))||allCards.some(c=>c.deckId===d.id&&(`${c.question} ${c.answer}`).toLocaleLowerCase('fr').includes(q)));
 const subjects=[...new Set(decks.map(d=>d.subject||'Sans matière'))].sort((a,b)=>a.localeCompare(b,'fr'));let html='';
 for(const subject of subjects){const rows=decks.filter(d=>(d.subject||'Sans matière')===subject);const expanded=expandedSubjects.has(subject)||!!q;
 html+=`<div class="subject-row"><button class="subject-folder" data-action="toggle-subject" data-subject="${esc(subject)}"><span class="folder-glyph">▰</span><span><strong>${esc(subject)}</strong><small>${rows.reduce((n,d)=>n+allCards.filter(c=>c.deckId===d.id).length,0)} cartes · ${rows.length} chapitres</small></span><b>${expanded?'−':'+'}</b></button><button class="mini-button subject-delete" data-action="delete-subject" data-subject="${esc(subject)}" aria-label="Supprimer la matière ${esc(subject)}" title="Supprimer toute cette matière">×</button></div>`;
 if(expanded)for(const d of rows){const cards=allCards.filter(c=>c.deckId===d.id);const due=cards.filter(c=>(c.dueAt||0)<=Date.now()).length;html+=`<button class="chapter-folder" data-action="open-deck" data-id="${esc(d.id)}"><span class="chapter-glyph">▤</span><span><strong>${esc(d.chapter)}</strong><small>${cards.length} cartes · ${due} à réviser</small></span><span>›</span></button>`;}
 }
 main.innerHTML=`<div class="page-heading"><div><div class="eyebrow">TON ORGANISATION</div><h1>Bibliothèque.</h1><p class="subtitle">Matières → chapitres → flashcards.</p></div><button class="primary-button" data-view="create">＋ Ajouter</button></div><div class="search-row"><input class="search-input" id="library-search" type="search" placeholder="Rechercher…" value="${esc(libraryQuery)}"></div>${html||`<div class="empty-state"><h3>Ta bibliothèque est vide.</h3><p>Ajoute des cartes manuellement ou importe plusieurs chapitres avec l'IA.</p><button class="primary-button" data-view="create">Créer des cartes</button></div>`}`;
 const input=document.getElementById('library-search');input?.addEventListener('input',e=>{libraryQuery=e.target.value;const pos=e.target.selectionStart;renderLibrary();const n=document.getElementById('library-search');n.focus();n.setSelectionRange(pos,pos);});
}

function renderDeckDetail(deckId) {
  const deck = getDeck(deckId);
  if (!deck) { selectedDeckId = null; renderLibrary(); return; }
  const cards = allCards.filter((card) => card.deckId === deckId);
  main.innerHTML = `<div class="page-heading"><div><div class="eyebrow">${esc(deck.subject)}</div><h1>${esc(deck.chapter)}</h1><p class="subtitle">${cards.length} flashcard(s) dans ce chapitre.</p></div><button class="ghost-button" data-action="back-library">← Retour</button></div>
    <div class="form-actions" style="margin-bottom:18px"><button class="primary-button" data-action="add-to-deck" data-id="${esc(deckId)}">＋ Ajouter une carte</button><button class="secondary-button" data-action="review-deck" data-id="${esc(deckId)}">Réviser ce chapitre</button><button class="danger-button" data-action="delete-deck" data-id="${esc(deckId)}">Supprimer ce chapitre</button></div>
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

const SYMBOL_GROUPS = [
  ['Grecques', [['α','\\alpha'],['β','\\beta'],['γ','\\gamma'],['δ','\\delta'],['ε','\\varepsilon'],['ζ','\\zeta'],['η','\\eta'],['θ','\\theta'],['ι','\\iota'],['κ','\\kappa'],['λ','\\lambda'],['μ','\\mu'],['ν','\\nu'],['ξ','\\xi'],['π','\\pi'],['ρ','\\rho'],['σ','\\sigma'],['τ','\\tau'],['υ','\\upsilon'],['φ','\\varphi'],['χ','\\chi'],['ψ','\\psi'],['ω','\\omega'],['Γ','\\Gamma'],['Δ','\\Delta'],['Θ','\\Theta'],['Λ','\\Lambda'],['Ξ','\\Xi'],['Π','\\Pi'],['Σ','\\Sigma'],['Υ','\\Upsilon'],['Φ','\\Phi'],['Ψ','\\Psi'],['Ω','\\Omega']]],
  ['Opérateurs et relations', [['∞','\\infty'],['±','\\pm'],['∓','\\mp'],['×','\\times'],['·','\\cdot'],['÷','\\div'],['≤','\\leq'],['≥','\\geq'],['≠','\\neq'],['≈','\\approx'],['≡','\\equiv'],['∝','\\propto'],['⊥','\\perp'],['∥','\\parallel'],['→','\\rightarrow'],['⇒','\\Rightarrow'],['↔','\\leftrightarrow'],['⇔','\\Leftrightarrow'],['∈','\\in'],['∉','\\notin'],['⊂','\\subset'],['⊆','\\subseteq'],['∪','\\cup'],['∩','\\cap'],['∅','\\emptyset'],['∀','\\forall'],['∃','\\exists']]],
  ['Indices et exposants', [['Indice libre _{ }','_{ }',1],['Exposant libre ^{ }','^{ }',1],['Indice n+1','_{n+1}'],['Indice n−1','_{n-1}'],['Indice 0','_{0}'],['Indice n','_{n}'],['Carré','^{2}'],['Cube','^{3}'],['Puissance −1','^{-1}'],['Puissance −2','^{-2}'],['Puissance −3','^{-3}'],['Puissance n','^{n}'],['Puissance x','^{x}'],['10 puissance −3','10^{-3}'],['e puissance x','e^{x}'],['Racine carrée','\\sqrt{}',1],['Racine cubique','\\sqrt[3]{}',1]]],
  ['Ensembles et maths expertes', [['N','\\mathbb{N}'],['Z','\\mathbb{Z}'],['Z barre','\\overline{\\mathbb{Z}}'],['Z barre simple','\\bar{Z}'],['Q','\\mathbb{Q}'],['R','\\mathbb{R}'],['C','\\mathbb{C}'],['Z/nZ','\\mathbb{Z}/n\\mathbb{Z}'],['Barre sur expression','\\overline{}',1],['Conjugué','\\bar{}',1],['Vecteur','\\vec{}',1],['Flèche AB','\\overrightarrow{AB}'],['Norme','\\left\\|x\\right\\|'],['Somme','\\sum_{k=0}^{n}'],['Produit','\\prod_{k=1}^{n}'],['Limite','\\lim_{n\\to\\infty}'],['Dérivée','\\frac{d}{dx}'],['Intégrale','\\int_{a}^{b}']]],
  ['Physique-chimie et unités SI', [['Δ','\\Delta'],['Δt','\\Delta t'],['Δv','\\Delta v'],['Vecteur F','\\vec{F}'],['mètre','\\mathrm{m}'],['seconde','\\mathrm{s}'],['kg','\\mathrm{kg}'],['ampère','\\mathrm{A}'],['kelvin','\\mathrm{K}'],['m·s⁻¹','\\mathrm{m}\\cdot\\mathrm{s}^{-1}'],['m·s⁻²','\\mathrm{m}\\cdot\\mathrm{s}^{-2}'],['kg·m·s⁻²','\\mathrm{kg}\\cdot\\mathrm{m}\\cdot\\mathrm{s}^{-2}'],['mol·L⁻¹','\\mathrm{mol}\\cdot\\mathrm{L}^{-1}'],['J·s','\\mathrm{J}\\cdot\\mathrm{s}'],['N','\\mathrm{N}'],['J','\\mathrm{J}'],['W','\\mathrm{W}'],['Pa','\\mathrm{Pa}'],['mol','\\mathrm{mol}'],['Hz','\\mathrm{Hz}'],['°C','{}^{\\circ}\\mathrm{C}'],['Ω','\\Omega'],['µs','\\mu\\mathrm{s}'],['mL','\\mathrm{mL}'],['L','\\mathrm{L}'],['eV','\\mathrm{eV}']]]
];
function symbolPicker(target) {
  return `<div class="symbol-picker"><div class="symbol-picker-head"><span>Insérer un symbole</span><button type="button" class="section-link" data-action="toggle-symbols" data-target="${target}">Afficher / masquer</button></div><div class="symbol-grid" data-symbol-grid="${target}" hidden>${SYMBOL_GROUPS.map(([name,items])=>`<div class="symbol-group"><strong>${name}</strong><div>${items.map(([label,value,cursorBack=0])=>`<button type="button" class="symbol-key" data-action="insert-symbol" data-target="${target}" data-symbol="${esc(value)}" data-cursor-back="${cursorBack}" title="Insérer ${esc(label)}">${esc(label)}</button>`).join('')}</div></div>`).join('')}<p class="inline-note">Pour les formules complexes, écris le LaTeX entre \\( ... \\), par exemple \\(u_{n+1}=u_n+r\\).</p></div></div>`;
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
    <div class="field"><label for="question">Question</label><textarea id="question" name="question" required placeholder="Écris une question précise…">${esc(edit?.question || '')}</textarea>${symbolPicker("question")}</div>
    <div class="field"><label for="question-media">Médias de la question</label><input class="file-input" id="question-media" name="questionMedia" type="file" accept="image/*,audio/*,video/*" multiple><small>Photos, sons ou vidéos depuis ton iPhone. 60 Mo maximum par fichier.</small></div>
    <div class="field"><label for="question-links">Liens de la question (facultatif)</label><input id="question-links" name="questionLinks" placeholder="https://… (un lien par ligne)" value="${esc((edit?.questionLinks || []).join('\n'))}"></div>
    <hr class="separator">
    <div class="field"><label for="answer">Réponse</label><textarea id="answer" name="answer" required placeholder="Écris la réponse à mémoriser…">${esc(edit?.answer || '')}</textarea>${symbolPicker("answer")}</div>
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
  const example = `#FLASHCARDS:4\n#SUBJECT: Physique-chimie\n#CHAPTER: Les ondes\n##CARD\nQ: Qu'est-ce qu'une onde mécanique ?\nA: La propagation d'une perturbation dans un milieu matériel, sans transport global de matière.\nTAGS: définition; cours\n##CARD\nQ: ...\nA: ...`;
  const prefill = subject || chapter ? `#FLASHCARDS:4\n#SUBJECT: ${subject || 'Matière'}\n#CHAPTER: ${chapter || 'Chapitre'}\n\n` : '';
  return `<form id="bulk-card-form" class="form-card">
    <div class="field"><label for="bulk-text">Flashcards au format FLASH v6 (compatible FLASH 6)</label><textarea class="large" id="bulk-text" name="bulkText" required placeholder="${esc(example)}">${esc(prefill)}</textarea><small>Colle ici la sortie de ton IA. Les champs Q et A peuvent contenir plusieurs lignes.</small></div>
    <div class="format-box"><div style="display:flex;align-items:center;justify-content:space-between;gap:9px"><strong style="font-size:11px">Format standard FLASH v6</strong><button class="section-link" type="button" data-action="copy-format">Copier le prompt IA</button></div><pre>#FLASHCARDS:4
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
  <section class="section"><div class="section-head"><h2>Comment utiliser l'IA ?</h2></div><div class="form-card"><p class="inline-note">1. Copie le prompt FLASH v6 avec le bouton ci-dessus.</p><p class="inline-note">2. Colle-le dans ChatGPT, puis ajoute ton cours à la fin.</p><p class="inline-note">3. Demande à l'IA de respecter exactement le format.</p><p class="inline-note" style="margin-bottom:0">4. Copie le résultat complet et colle-le ici.</p></div></section>`;
}

function parseFlashText(text){
 const lines=String(text||'').replace(/\r/g,'').split('\n');const cards=[];let subject='',chapter='',cur=null,field=null;
 const push=()=>{if(cur&&cur.question.trim()&&cur.answer.trim())cards.push({...cur,subject:cur.subject||subject||'Matière à classer',chapter:cur.chapter||chapter||'Chapitre à classer'});cur=null;field=null;};
 for(const raw of lines){const line=raw.trimEnd(),t=line.trim();if(!t){if(cur&&field)cur[field]+='\n';continue;}let m;
 if((m=t.match(/^#SUBJECT\s*:\s*(.*)$/i))){push();subject=m[1].trim();continue;}
 if((m=t.match(/^#CHAPTER\s*:\s*(.*)$/i))){push();chapter=m[1].trim();continue;}
 if(/^##CARD$/i.test(t)){push();cur={question:'',answer:'',tags:[],subject,chapter};continue;}
 if(!cur){if((m=t.match(/^Q\s*:\s*(.*)$/i))){cur={question:m[1],answer:'',tags:[],subject,chapter};field='question';}continue;}
 if((m=t.match(/^Q\s*:\s*(.*)$/i))){cur.question=m[1];field='question';continue;}
 if((m=t.match(/^A\s*:\s*(.*)$/i))){cur.answer=m[1];field='answer';continue;}
 if((m=t.match(/^TAGS?\s*:\s*(.*)$/i))){cur.tags=m[1].split(/[;,]/).map(x=>x.trim()).filter(Boolean);field=null;continue;}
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
    if (!parsed.cards.length) return showToast('Aucune carte valide trouvée. Vérifie le format FLASH v6.');
    try {
      const decks = new Map();
      for (const item of parsed.cards) {
        const key = `${item.subject}\\u0000${item.chapter}`;
        let deck = decks.get(key);
        if (!deck) { deck = await findOrCreateDeck(item.subject, item.chapter); decks.set(key, deck); }
        await dbPut('cards', { id: uid(), deckId: deck.id, question: item.question.trim(), answer: item.answer.trim(),
          questionMedia: [], answerMedia: [], questionLinks: [], answerLinks: [], tags: item.tags,
          createdAt: Date.now(), dueAt: Date.now(), interval: 0, easeFactor: 2.5, repetitions: 0,
          lapses: 0, totalReviews: 0, lastReviewedAt: null });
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
      <div class="form-card"><div class="stats-row"><span>Base de données locale</span><strong>${dbCheck ? 'IndexedDB actif' : 'Indisponible'}</strong></div><div class="stats-row"><span>Cartes enregistrées</span><strong>${total}</strong></div><div class="stats-row"><span>Fichiers médias</span><strong>${media.length} · ${formatBytes(mediaBytes)}</strong></div><div class="stats-row"><span>Journal des révisions</span><strong>${allReviewLogs.length} événements</strong></div><div class="stats-row"><span>Stockage navigateur utilisé</span><strong>${browserUsage}</strong></div><div class="stats-row" style="border:0"><span>Protection contre l'éviction</span><strong>${esc(persistedText)}</strong></div>
      <p class="inline-note">Chaque carte est enregistrée dans IndexedDB, le stockage local de Safari pour cette application. Le test ci-dessus écrit une donnée temporaire puis la relit depuis la base locale. Aucune carte ni aucun média n'est envoyé à un serveur. iOS garde toutefois le contrôle du stockage du navigateur : une suppression des données Safari ou du site peut effacer les cartes. Une sauvegarde reste indispensable.</p>
      <div class="form-actions"><button class="secondary-button" data-action="verify-storage">Vérifier le stockage</button></div></div>
    </section>
    <section class="section settings-section"><div class="section-head"><h2>Sauvegardes</h2></div><div class="form-card"><p class="inline-note">La sauvegarde inclut les cartes, leur progression et les fichiers audio, images et vidéos. Conserve le fichier exporté dans l'app Fichiers ou sur un autre support.</p><div class="form-actions" style="margin-top:15px"><button class="primary-button" data-action="export-backup">Exporter ma sauvegarde</button><button class="secondary-button" data-action="import-backup">Importer une sauvegarde</button></div></div></section>
    <section class="section settings-section"><div class="section-head"><h2>À propos</h2></div><div class="form-card"><div class="stats-row"><span>Version</span><strong>FLASH 6.0</strong></div><div class="stats-row"><span>Algorithme</span><strong>FSRS-6 provisoire · cible 90 % · journal détaillé</strong></div><div class="stats-row"><span>Mode hors ligne</span><strong style="color:var(--green)">Disponible après installation</strong></div><div class="stats-row" style="border:0"><span>Serveur de données</span><strong>Aucun</strong></div></div></section>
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
    const backup = { format: 'FLASH_BACKUP', version: 2, exportedAt: new Date().toISOString(), decks: allDecks, cards, reviewLogs: allReviewLogs, examPlans };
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
  if (backup.format !== 'FLASH_BACKUP' || ![1, 2].includes(backup.version) || !Array.isArray(backup.decks) || !Array.isArray(backup.cards)) throw new Error('Ce fichier ne semble pas être une sauvegarde FLASH valide.');
  if (!confirm(`Importer ${backup.cards.length} cartes et ${backup.decks.length} chapitres ? Les éléments portant le même identifiant seront remplacés.`)) return;
  for (const deck of backup.decks) await dbPut('decks', deck);
  for (const source of backup.cards) {
    const card = { ...source };
    for (const key of ['questionMedia', 'answerMedia']) {
      card[key] = await Promise.all((source[key] || []).map(async (media) => ({ id: media.id || uid(), name: media.name, type: media.type, size: media.size, blob: base64ToBlob(media.base64 || '', media.type) })));
    }
    await dbPut('cards', card);
  }
  if (Array.isArray(backup.examPlans)) { examPlans = backup.examPlans; await dbPut('settings', { key: 'examPlans', value: examPlans }); }
  for (const log of (Array.isArray(backup.reviewLogs) ? backup.reviewLogs : [])) {
    if (log?.id && (log?.c || log?.cardId)) { const compact = log.c ? log : { id: log.id, c: log.cardId, t: log.reviewedAt, g: log.grade, e: log.elapsedDays, iv0: log.scheduledDaysBefore, du0: log.dueAtBefore, ms: log.responseTimeMs, late: log.daysLate, s0: log.stabilityBefore, d0: log.difficultyBefore, s1: log.stabilityAfter, d1: log.difficultyAfter, r: log.retrievabilityBefore, du1: log.dueAtAfter, iv1: log.scheduledDaysAfter, st0: log.stateBefore, st1: log.stateAfter, m: log.model }; await dbPut('reviewLogs', compact); }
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
  const logs = allReviewLogs.filter(log => log.c === cardId);
  for (const log of logs) await dbDelete('reviewLogs', log.id);
  await refreshData();
  if (selectedDeckId) renderDeckDetail(selectedDeckId); else renderLibrary();
  showToast('Flashcard supprimée.');
}

async function deleteDeck(deckId) {
  const deck = getDeck(deckId);
  if (!deck) return;
  const cards = allCards.filter((card) => card.deckId === deckId);
  if (!confirm(`Supprimer le chapitre « ${deck.subject} · ${deck.chapter} » et ses ${cards.length} carte(s) ? Cette action est définitive.`)) return;
  for (const card of cards) {
    await dbDelete('cards', card.id);
    for (const log of allReviewLogs.filter(item => item.c === card.id)) await dbDelete('reviewLogs', log.id);
  }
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
  for (const card of cards) {
    await dbDelete('cards', card.id);
    for (const log of allReviewLogs.filter(item => item.c === card.id)) await dbDelete('reviewLogs', log.id);
  }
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
    const transaction = database.transaction(['cards', 'decks', 'settings', 'reviewLogs'], 'readwrite');
    transaction.objectStore('cards').clear(); transaction.objectStore('decks').clear(); transaction.objectStore('settings').clear(); transaction.objectStore('reviewLogs').clear();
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
    else if (action === 'review-setup') { reviewStartedCardId=null;reviewStartedAt=0;reviewMode='spaced';reviewSetup=true;window.__flashReviewFilter=null;reviewRevealed=false;reviewOrder=[];activeReviewCardId=null;view='review';renderReview();document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='review')); }
    else if(action==='toggle-subject'){const sub=button.dataset.subject;expandedSubjects.has(sub)?expandedSubjects.delete(sub):expandedSubjects.add(sub);renderLibrary();}
    else if(action==='delete-subject'){await deleteSubject(button.dataset.subject);}
    else if(action==='save-exam'){const date=document.getElementById('exam-date')?.value||'';if(!date)return showToast('Choisis une date pour ce DS.');if(date<localDateInputValue())return showToast('La date du DS doit être aujourd’hui ou dans le futur.');const scopes=collectScopes('exam');const plan={id:uid(),date,title:'Devoir surveillé',scopes};examPlans.push(plan);await dbPut('settings',{key:'examPlans',value:examPlans});showToast('DS ajouté au suivi.');renderReview();}
    else if(action==='delete-exam'){examPlans=examPlans.filter(plan=>plan.id!==button.dataset.id);await dbPut('settings',{key:'examPlans',value:examPlans});showToast('DS supprimé.');renderReview();}
    else if(action==='review-exam'){const plan=examPlans.find(item=>item.id===button.dataset.id);if(!plan)return;const cards=scopeCards(plan.scopes||[]);if(!cards.length)return showToast('Aucune carte dans le programme de ce DS.');window.__flashReviewFilter=null;view='review';document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view==='review'));startSpacedSession(cards);}
    else if(action==='start-spaced'||action==='continue-spaced'){startSpacedSession();}
    else if(action==='start-white'){whiteStartedCardId=null;whiteStartedAt=0;const scope=collectScopes('white');const queue=shuffleCards(scopeCards(scope));if(!queue.length)return showToast('Aucune carte dans ce périmètre.');whiteSession={queue:queue.map(c=>c.id),currentId:queue[0].id,attempted:0,failed:[]};reviewMode='white';reviewSetup=false;reviewRevealed=false;renderReview();}
    else if(action==='white-fail'){const now=Date.now();await dbPut('reviewLogs',{id:uid(),c:whiteSession.currentId,t:now,g:1,ms:Math.max(0,now-(whiteStartedAt||now)),k:'w',m:'none'});whiteSession.failed.push(whiteSession.currentId);whiteSession.attempted++;whiteStartedCardId=null;whiteStartedAt=0;const id=whiteSession.queue.shift();whiteSession.queue.push(id);whiteSession.currentId=whiteSession.queue[0]||null;reviewRevealed=false;renderWhiteReview();}
    else if(action==='white-pass'){const now=Date.now();await dbPut('reviewLogs',{id:uid(),c:whiteSession.currentId,t:now,g:3,ms:Math.max(0,now-(whiteStartedAt||now)),k:'w',m:'none'});whiteSession.attempted++;whiteStartedCardId=null;whiteStartedAt=0;whiteSession.queue.shift();whiteSession.currentId=whiteSession.queue[0]||null;reviewRevealed=false;renderWhiteReview();}
    else if (action === 'reveal') { reviewRevealed = true; renderReview(); }
    else if (action === 'rate') { await rateCurrentCard(button.dataset.rating); }
    else if (action === 'create-mode') { createMode = button.dataset.mode; editingCardId = null; renderCreate(); }
    else if (action === 'show-manual') { createMode = 'manual'; renderCreate(); }
    else if (action === 'cancel-edit') { editingCardId = null; selectedDeckId = null; view = 'library'; render(); }
    else if (action === 'toggle-symbols') { const grid=document.querySelector(`[data-symbol-grid="${button.dataset.target}"]`); if(grid) grid.hidden=!grid.hidden; }
    else if (action === 'insert-symbol') { const field=document.getElementById(button.dataset.target); if(field){ const start=field.selectionStart ?? field.value.length, end=field.selectionEnd ?? start, symbol=button.dataset.symbol || ''; field.setRangeText(symbol,start,end,'end'); field.focus(); const back=Number(button.dataset.cursorBack||0); if(back>0){const pos=field.selectionStart-back;field.setSelectionRange(pos,pos);} } }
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
    const savedPlans = await dbGet('settings', 'examPlans');
    if (Array.isArray(savedPlans?.value)) examPlans = savedPlans.value;
    else { const legacy = await dbGet('settings', 'examPlan'); examPlans = normalizeLegacyExam(legacy?.value); if (examPlans.length) await dbPut('settings',{key:'examPlans',value:examPlans}); }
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
