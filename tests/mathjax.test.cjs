const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');

test('offline MathJax bundle, local fonts and licence are included', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const component = path.join(root, 'vendor/mathjax/tex-chtml-full.js');
  const fonts = path.join(root, 'vendor/mathjax/output/chtml/fonts/woff-v2');
  assert.ok(fs.existsSync(component), 'MathJax browser bundle is missing');
  assert.ok(fs.statSync(component).size > 500_000, 'MathJax bundle looks incomplete');
  assert.ok(fs.existsSync(path.join(root, 'vendor/mathjax/LICENSE-MATHJAX.txt')));
  assert.ok(fs.readdirSync(fonts).filter(name => name.endsWith('.woff')).length >= 20, 'MathJax CHTML fonts are incomplete');
  assert.ok(html.includes('./vendor/mathjax/tex-chtml-full.js'));
  assert.ok(html.includes("'mathtools', 'mhchem'"), 'mathtools and mhchem must be enabled');
  assert.ok(!html.includes("'physics'"), 'physics must not be activated unless its separate extension is bundled and loaded');
  assert.ok(html.includes("fontURL: './vendor/mathjax/output/chtml/fonts/woff-v2'"));
  assert.ok(!html.includes('cdn.jsdelivr.net') && !html.includes('cdnjs.cloudflare.com'));
});
