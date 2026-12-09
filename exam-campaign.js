/* FLASH V7 — projection locale du programme de préparation à un DS.
 * La campagne est un plan prévisionnel séparé du scheduler FSRS réel.
 * Elle ne modifie jamais mémoire, dueAt, intervalle ou historique des cartes.
 * Les échéances sont recalculées depuis les réponses réellement enregistrées.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_EXAM_CAMPAIGN = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY = 86_400_000;

  function ordinal(dayKey) {
    const match = String(dayKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) throw new TypeError(`Date de campagne invalide : ${dayKey}`);
    return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY);
  }

  function keyFromOrdinal(value) {
    return new Date(value * DAY).toISOString().slice(0, 10);
  }

  function clampInt(value, min, max) {
    return Math.max(min, Math.min(max, Math.floor(Number(value) || 0)));
  }

  function build(plan, cards, options = {}) {
    const fsrs = options.fsrs;
    if (!fsrs || typeof fsrs.step !== 'function' || typeof fsrs.nextInterval !== 'function' || typeof fsrs.retrievability !== 'function') {
      throw new TypeError('Le moteur FSRS-7 est requis pour établir le programme du DS.');
    }
    if (!plan || !/^\d{4}-\d{2}-\d{2}$/.test(String(plan.date || ''))) {
      throw new TypeError('Le DS doit avoir une date valide.');
    }
    const now = Number(options.now) || Date.now();
    const dayStart = typeof options.dayStart === 'function'
      ? options.dayStart
      : timestamp => new Date(timestamp).setHours(0, 0, 0, 0);
    const dateKey = typeof options.dateKey === 'function'
      ? options.dateKey
      : timestamp => {
          const date = new Date(timestamp);
          const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
          return local.toISOString().slice(0, 10);
        };
    const stateOf = typeof options.stateOf === 'function' ? options.stateOf : card => card.schedulerState || 'new';
    const retention = Math.max(0.75, Math.min(0.98, Number(options.retention) || 0.95));
    const todayKey = dateKey(now); // Civil date, not Anki's rollover date.
    const todayCivil = ordinal(todayKey);
    const schedulerToday = ordinal(dateKey(dayStart(now)));
    const examCivil = ordinal(plan.date);
    const examTimestamp = new Date(`${plan.date}T12:00:00`).getTime();
    const examScheduler = ordinal(dateKey(dayStart(examTimestamp)));
    const lastSafeCivil = examCivil - 1; // No forecast task on the test day itself.
    const horizon = Math.max(0, examCivil - todayCivil);
    const maxForecastReviews = clampInt(options.maxForecastReviews || 16, 1, 32);
    const tasks = [];
    const cardResults = [];
    const civilForScheduler = schedulerDay => todayCivil + Math.max(0, schedulerDay - schedulerToday);
    const schedulerForCivil = civilDay => schedulerToday + (civilDay - todayCivil);
    const schedulerOrdinalForTimestamp = timestamp => ordinal(dateKey(dayStart(Number(timestamp) || now)));

    if (examCivil < todayCivil) {
      return Object.freeze({ planId: plan.id || null, examDate: plan.date, daysLeft: horizon, totalCards: cards.length,
        atRiskCards: 0, scheduledCards: 0, totalTasks: 0, tasksToday: 0, tasks: [], byDay: [], cards: [], expired: true, retention, today: todayKey });
    }

    for (const card of cards) {
      const cardFsrs = typeof options.modelForCard === 'function' ? options.modelForCard(card) : fsrs;
      if (!cardFsrs || typeof cardFsrs.step !== 'function' || typeof cardFsrs.nextInterval !== 'function' || typeof cardFsrs.retrievability !== 'function') {
        throw new TypeError(`Un moteur FSRS valide est requis pour la carte ${card.id || ''}.`);
      }
      const state = stateOf(card);
      const hasLearnedMemory = Number(card.fsrsStability) > 0 && Number(card.fsrsDifficulty) > 0;
      const legacyModel = String(card.memoryModel || card.schedulerVersion || '').startsWith('FSRS-6');
      let memory = null;
      if (hasLearnedMemory && legacyModel) {
        memory = { stability: Number(card.fsrsStability), difficulty: Number(card.fsrsDifficulty) };
      } else if (hasLearnedMemory) {
        const fast = Number(card.fsrsStabilityFast);
        if (!(fast > 0) || !Number.isFinite(fast)) {
          throw new Error(`État FSRS-7 incomplet pour ${card.id || 'une carte'} : stabilityFast manquant, reconstruction historique requise.`);
        }
        memory = { stability: Number(card.fsrsStability), stabilityFast: fast, difficulty: Number(card.fsrsDifficulty) };
      }
      let lastReviewScheduler = card.lastReviewedAt ? schedulerOrdinalForTimestamp(card.lastReviewedAt) : schedulerToday;
      let dueScheduler = card.dueAt ? schedulerOrdinalForTimestamp(card.dueAt) : schedulerToday;
      let currentState = state;
      const cardTasks = [];
      const originalPredictedAtExam = memory && examScheduler >= lastReviewScheduler
        ? cardFsrs.retrievability(memory, examScheduler - lastReviewScheduler)
        : 0;
      const isAtRisk = currentState === 'new' || currentState === 'learning' || currentState === 'relearning'
        || !memory || originalPredictedAtExam < retention;

      const addTask = (civilDay, kind, predicted = null) => {
        if (civilDay < todayCivil || civilDay > lastSafeCivil) return false;
        cardTasks.push({ day: civilDay, kind, predicted });
        return true;
      };

      // New cards: first exposure now, then the default 10-minute learning step.
      // Both are visible in today's workload; they are not saved as future reviews.
      if (currentState === 'new' || !memory) {
        if (todayCivil <= lastSafeCivil) {
          addTask(todayCivil, 'new');
          memory = cardFsrs.step(null, 3, 0);
          addTask(todayCivil, 'learning'); // the default 10-minute follow-up step
          memory = cardFsrs.step(memory, 3, 0);
          lastReviewScheduler = schedulerToday;
          dueScheduler = schedulerToday;
          currentState = 'review';
        }
      } else if (currentState === 'learning' || currentState === 'relearning') {
        if (todayCivil <= lastSafeCivil) {
          const stepScheduler = Math.max(schedulerToday, dueScheduler);
          const stepCivil = Math.max(todayCivil, Math.min(lastSafeCivil, civilForScheduler(stepScheduler)));
          const remaining = clampInt(card.learningRemaining || (currentState === 'relearning' ? 1 : 2), 1, 8);
          const kind = currentState;
          for (let step = 0; step < remaining; step += 1) {
            addTask(stepCivil, kind, step === 0 ? originalPredictedAtExam : null);
            const elapsed = step === 0 ? Math.max(0, stepScheduler - lastReviewScheduler) : 0;
            memory = cardFsrs.step(memory, 3, elapsed);
            lastReviewScheduler = stepScheduler;
          }
          dueScheduler = stepScheduler;
          currentState = 'review';
        }
      }

      // Simulated future grades are all Good. This creates a study plan, not a
      // promise of recall: the plan is rebuilt after each real student answer.
      for (let sequence = 0; memory && currentState === 'review' && cardTasks.length < maxForecastReviews; sequence += 1) {
        if (lastReviewScheduler >= examScheduler) break;
        const predictedAtExam = cardFsrs.retrievability(memory, Math.max(0, examScheduler - lastReviewScheduler));
        let targetDays = Math.max(1, Math.floor(cardFsrs.nextInterval(memory, retention))); // floor to avoid planning after the target recall threshold
        targetDays = Math.min(36500, targetDays);
        const targetScheduler = lastReviewScheduler + targetDays;
        const normalDueScheduler = sequence === 0 ? dueScheduler : targetScheduler;
        let nextScheduler = Math.max(schedulerToday, Math.min(targetScheduler, normalDueScheduler));
        let nextCivil = civilForScheduler(nextScheduler);

        if (nextCivil > lastSafeCivil) {
          if (predictedAtExam < retention && lastSafeCivil >= todayCivil) {
            nextCivil = lastSafeCivil;
            nextScheduler = schedulerForCivil(nextCivil);
          } else {
            break;
          }
        }
        if (nextScheduler <= lastReviewScheduler) {
          nextScheduler = lastReviewScheduler + 1;
          nextCivil = Math.max(todayCivil, civilForScheduler(nextScheduler));
        }
        if (nextCivil > lastSafeCivil || nextCivil < todayCivil) break;

        const predictedBefore = cardFsrs.retrievability(memory, Math.max(0, nextScheduler - lastReviewScheduler));
        if (!addTask(nextCivil, 'review', predictedBefore)) break;
        memory = cardFsrs.step(memory, 3, Math.max(0, nextScheduler - lastReviewScheduler));
        lastReviewScheduler = nextScheduler;
        dueScheduler = lastReviewScheduler + Math.max(1, Math.floor(cardFsrs.nextInterval(memory, retention)));
      }

      for (let index = 0; index < cardTasks.length; index += 1) {
        const task = cardTasks[index];
        tasks.push({
          cardId: card.id,
          date: keyFromOrdinal(task.day),
          day: task.day,
          kind: task.kind,
          sequence: index + 1,
          predictedRecallBefore: task.predicted == null ? null : Math.max(0, Math.min(1, task.predicted))
        });
      }
      cardResults.push({
        cardId: card.id,
        state,
        atRisk: isAtRisk,
        predictedAtExam: memory && currentState === 'review'
          ? Math.max(0, Math.min(1, cardFsrs.retrievability(memory, Math.max(0, examScheduler - lastReviewScheduler))))
          : originalPredictedAtExam,
        taskCount: cardTasks.length,
        firstTaskDate: cardTasks.length ? keyFromOrdinal(cardTasks[0].day) : null
      });
    }

    tasks.sort((a, b) => a.day - b.day || a.sequence - b.sequence || String(a.cardId).localeCompare(String(b.cardId)));
    const daily = new Map();
    for (const task of tasks) {
      const item = daily.get(task.date) || { date: task.date, day: task.day, total: 0, newCards: 0, learning: 0, reviews: 0, cardIds: [] };
      item.total += 1;
      if (task.kind === 'new') item.newCards += 1;
      else if (task.kind === 'learning' || task.kind === 'relearning') item.learning += 1;
      else item.reviews += 1;
      item.cardIds.push(task.cardId);
      daily.set(task.date, item);
    }
    const byDay = [...daily.values()].sort((a, b) => a.day - b.day).map(item => ({
      ...item,
      uniqueCards: new Set(item.cardIds).size,
      cardIds: undefined
    }));
    const tasksToday = tasks.filter(task => task.date === todayKey);
    return Object.freeze({
      planId: plan.id || null,
      examDate: plan.date,
      daysLeft: horizon,
      totalCards: cards.length,
      atRiskCards: cardResults.filter(item => item.atRisk).length,
      scheduledCards: cardResults.filter(item => item.taskCount > 0).length,
      totalTasks: tasks.length,
      tasksToday: tasksToday.length,
      tasks,
      byDay,
      cards: cardResults,
      expired: false,
      retention,
      today: todayKey,
      schedulerToday: keyFromOrdinal(schedulerToday),
      assumptions: 'Prévision non enregistrée : elle suppose une réponse « Bien » aux étapes futures, utilise le jour de révision Anki (changement à 4 h par défaut) et s’arrête la veille du DS. Les réponses réelles recalculent le programme.'
    });
  }

  return Object.freeze({ VERSION: '1.0.0', DAY, ordinal, keyFromOrdinal, build });
});
