const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

test('PWA manifest and all service-worker precache files are valid and local', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.lang, 'fr-FR');
  assert.equal(manifest.display, 'standalone');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const body = sw.split('const APP_FILES = [')[1]?.split('];')[0];
  assert.ok(body, 'service worker precache list is missing');
  const entries = [...body.matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.ok(entries.length >= 30, 'expected all offline engine/font assets');
  for (const entry of entries) {
    const relative = entry.split('?')[0].replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, relative)), `missing offline resource: ${entry}`);
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /\.\/vendor\/mathjax\/tex-chtml-full\.js/);
  assert.doesNotMatch(html, /https:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)/);
});

test('local database schema upgrade is additive and symbol catalogue is absent', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /const DB_NAME = 'flash-local-v5'/);
  assert.match(app, /const DB_VERSION = 5/);
  assert.match(app, /createIndex\('byCard'/);
  assert.match(app, /createIndex\('byReviewedAt'/);
  assert.doesNotMatch(app, /SYMBOL_GROUPS/);
  assert.match(app, /typesetPromise/);
  assert.match(app, /startup\?\.promise/);
});
