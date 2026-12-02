const assert = require('node:assert/strict');
const { test } = require('node:test');
const math = require('../math-delimiters.js');
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

test('supports existing inline TeX and display TeX delimiters', () => {
  const tokens = math.tokenize('Angle \\(\\theta\\) et formule \\[x^2=1\\]');
  assert.deepEqual(tokens.filter(t => t.type !== 'text').map(t => [t.type,t.value]), [['inline','\\theta'],['display','x^2=1']]);
});

test('normalizes the exact diffraction AI output using dollar delimiters', () => {
  const text = "La diffraction est nettement observée lorsque la taille $a$ de l'ouverture ou de l'obstacle est de l'ordre de grandeur ou inférieure à la longueur d'onde ($a \\sim \\lambda$ ou $a \\ll \\lambda$).";
  const tokens = math.tokenize(text);
  assert.deepEqual(tokens.filter(t => t.type !== 'text').map(t => t.value), ['a','a \\sim \\lambda','a \\ll \\lambda']);
  const html = math.render(text, esc);
  assert.equal((html.match(/class="math-inline"/g) || []).length, 3);
  assert.match(html, /\\\(a \\sim \\lambda\\\)/);
});

test('keeps prices and escaped dollar signs as ordinary text', () => {
  const text = 'Prix : $2.50 pour le premier, puis $2.00. Montant escaped : \\$12';
  const tokens = math.tokenize(text);
  assert.equal(tokens.filter(t => t.type !== 'text').length, 0);
});

test('supports display double-dollar TeX', () => {
  const tokens = math.tokenize('$$\\sum_{k=0}^n k$$');
  assert.deepEqual(tokens.filter(t => t.type !== 'text').map(t => [t.type,t.value]), [['display','\\sum_{k=0}^n k']]);
});

test('supports a number used as an inline mathematical expression', () => {
  const tokens = math.tokenize('La valeur est $2$.');
  assert.deepEqual(tokens.filter(t => t.type !== 'text').map(t => t.value), ['2']);
});
