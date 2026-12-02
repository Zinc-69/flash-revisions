/* Offline worker: keeps the personalized FSRS fit away from the review UI. */
'use strict';
importScripts('./fsrs-optimizer.js?v=8.0.0');
self.onmessage = (event) => {
  const logs = Array.isArray(event.data?.reviewLogs) ? event.data.reviewLogs : [];
  const numRelearningSteps = Math.max(1, Math.min(4, Math.trunc(Number(event.data?.numRelearningSteps) || 1)));
  try {
    const result = self.FLASH_FSRS_OPTIMIZER.optimize(logs, {
      numRelearningSteps,
      onProgress: (progress) => self.postMessage({ type: 'progress', progress })
    });
    self.postMessage({ type: 'done', result });
  } catch (error) {
    self.postMessage({ type: 'error', message: error?.message || 'Échec de l’optimisation FSRS.' });
  }
};
