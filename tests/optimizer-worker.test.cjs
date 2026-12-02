const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

function runWorker(message) {
  let captured = null;
  const self = {
    postMessage: (value) => { self.lastMessage = value; },
    FLASH_FSRS_OPTIMIZER: {
      optimize: (_logs, options) => {
        captured = options;
        return { status: 'insufficient-data', weights: [], observations: 0 };
      }
    }
  };
  const context = {
    self,
    importScripts: () => {},
    Math,
    Number,
    Array,
    Error
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../optimizer-worker.js'), 'utf8'), context);
  self.onmessage({ data: message });
  return { captured, message: self.lastMessage };
}

test('optimizer worker forwards configured relearning step count', () => {
  const result = runWorker({ reviewLogs: [], numRelearningSteps: 3 });
  assert.equal(result.captured.numRelearningSteps, 3);
  assert.equal(result.message.type, 'done');
});

test('optimizer worker clamps invalid relearning step count', () => {
  const result = runWorker({ reviewLogs: [], numRelearningSteps: 99 });
  assert.equal(result.captured.numRelearningSteps, 4);
});
