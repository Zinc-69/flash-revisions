/* Normalize inline/display TeX delimiters for MathJax without enabling global $ parsing. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FLASH_MATH_DELIMITERS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  function isEscaped(text, index) {
    let slashes = 0;
    for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) slashes++;
    return (slashes & 1) === 1;
  }
  function looksLikeMath(content) {
    const value = content.trim();
    if (!value) return false;
    // Do not mistake prices, currency strings and ordinary prose for math.
    // Bare variables and numeric literals are common AI outputs ($a$, $2$).
    // A currency amount without a closing delimiter ($2.50) is never tokenized.
    if (/^[A-Za-z](?:_[A-Za-z0-9]+)?$/.test(value)) return true;
    if (/^[+-]?\d+(?:[.,]\d+)?$/.test(value)) return true;
    if (/\\[A-Za-z]+/.test(value)) return true;
    if (/[=<>^_{}]|[∑∫√∞≈≠≤≥∝∂∇∈∉⊂⊆∪∩±×÷·→↔⇔]/u.test(value)) return true;
    if (!/\s/.test(value) && /^[A-Za-z0-9().,+*/-]+$/.test(value) && /[A-Za-z]/.test(value) && /[0-9]/.test(value)) return true;
    return false;
  }
  function tokenize(text) {
    const tokens = [];
    let i = 0;
    let plainStart = 0;
    const pushPlain = end => { if (end > plainStart) tokens.push({ type: 'text', value: text.slice(plainStart, end) }); };
    while (i < text.length) {
      if (text.startsWith('\\[', i) && !isEscaped(text, i)) {
        const end = text.indexOf('\\]', i + 2);
        if (end > i + 2) { pushPlain(i); tokens.push({ type: 'display', value: text.slice(i + 2, end) }); i = end + 2; plainStart = i; continue; }
      }
      if (text.startsWith('\\(', i) && !isEscaped(text, i)) {
        const end = text.indexOf('\\)', i + 2);
        if (end > i + 2) { pushPlain(i); tokens.push({ type: 'inline', value: text.slice(i + 2, end) }); i = end + 2; plainStart = i; continue; }
      }
      if (text.startsWith('$$', i) && !isEscaped(text, i)) {
        const end = text.indexOf('$$', i + 2);
        if (end > i + 2 && !text.slice(i + 2, end).includes('$$')) {
          pushPlain(i); tokens.push({ type: 'display', value: text.slice(i + 2, end) }); i = end + 2; plainStart = i; continue;
        }
      }
      if (text[i] === '$' && !isEscaped(text, i)) {
        const end = text.indexOf('$', i + 1);
        if (end > i + 1 && !text.slice(i + 1, end).includes('\n') && !isEscaped(text, end)) {
          const expression = text.slice(i + 1, end);
          if (looksLikeMath(expression)) {
            pushPlain(i); tokens.push({ type: 'inline', value: expression }); i = end + 1; plainStart = i; continue;
          }
        }
      }
      i++;
    }
    pushPlain(text.length);
    return tokens;
  }
  function render(value, escapeHtml) {
    const text = String(value ?? '');
    return tokenize(text).map(part => {
      if (part.type === 'text') return escapeHtml(part.value).replace(/\n/g, '<br>');
      const expression = escapeHtml(part.value.trim());
      return part.type === 'display'
        ? `<div class="math-block">\\[${expression}\\]</div>`
        : `<span class="math-inline">\\(${expression}\\)</span>`;
    }).join('');
  }
  return Object.freeze({ tokenize, render, looksLikeMath });
});
