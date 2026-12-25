// Formulas written as plain text (⌊2048 / 150⌋, ⌈log₂ b⌉, 2^12) are turned into mathematics wherever they appear,
// including text that widgets add later: a floor or ceiling bracket becomes a real bracket around a stacked fraction,
// letters become italic variables, log₂ and x_i get subscripts, a^b a superscript. Inputs, code and SQL are left alone.
const SKIP = "pre, code, kbd, textarea, input, select, option, svg, script, style, .math, .math-block, .sqlbox, .codeview, .sqlview, [contenteditable]";
const TRIGGER = /[⌊⌈]|log₂|log_|\d\^\d|\b[rw]\d\([A-Z]\)/;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const WORDS = new Set(["log", "ln", "mod", "max", "min"]);

/** One expression (already HTML-escaped) → math HTML: variables in italics, subscripts, superscripts. */
function terms(x) {
  x = x.replace(/log₂/g, "log_2").replace(/log(\d+)(?=[\s(])/g, "log_$1").replace(/ᵢ/g, "_i");
  // pull out subscripts and superscripts first, so that their letters stay upright and tags are not touched
  x = x.replace(/_([A-Za-z0-9]+)/g, "\u0001$1\u0002")
    .replace(/([A-Za-z\d)])\^\(([^)]+)\)/g, "$1\u0003$2\u0004")
    .replace(/(\d)\^(\d+)/g, "$1\u0003$2\u0004");
  x = x.split(/(\u0001[^\u0002]*\u0002|\u0003[^\u0004]*\u0004|&\w+;)/).map((part, i) =>
    i % 2 ? part : part.replace(/[A-Za-z]+/g, (m) => (WORDS.has(m) ? m : `<var>${m}</var>`))).join("");
  return x.replace(/\u0001([^\u0002]*)\u0002/g, "<sub>$1</sub>").replace(/\u0003([^\u0004]*)\u0004/g, "<sup>$1</sup>");
}
// the last "/" at parenthesis depth 0 splits a fraction; outer parentheses of a whole side are dropped
function frac(x) {
  let depth = 0, at = -1;
  for (let i = 0; i < x.length; i++) {
    const c = x[i];
    if (c === "(") depth++; else if (c === ")") depth--; else if (c === "/" && depth === 0) at = i;
  }
  if (at < 0) return terms(x.trim());
  const strip = (s) => { s = s.trim(); return /^\((?:[^()]|\([^()]*\))*\)$/.test(s) ? s.slice(1, -1) : s; };
  return `<span class="frac"><span>${terms(strip(x.slice(0, at)))}</span><span>${terms(strip(x.slice(at + 1)))}</span></span>`;
}
// an optional left side ("bfr = ", "fo = bfrᵢ = ") joins the bracket, so the whole equation is set as mathematics
const BR = /((?:\b[A-Za-z]+(?:_[A-Za-z0-9]+|ᵢ)?\s?=\s?)*)([⌊⌈])([^⌊⌋⌈⌉\n]{1,90}?)([⌋⌉])/g;
function convert(text) {
  let s = esc(text);
  s = s.replace(BR, (m, lhs, l, inner, r) => `<span class="math">${lhs ? terms(lhs.replace(/\s?=\s?/g, " = ")) : ""}<span class="br">${l}</span>${frac(inner)}<span class="br">${r}</span></span>`);
  // log₂ b and 2^12 outside brackets
  s = s.replace(/(^|[^>\w])(log₂\s?[A-Za-z0-9]+(?:[.,]\d+)*|log_[A-Za-z0-9]+\s?[A-Za-z0-9]+(?:[.,]\d+)*)/g, (m, pre, e) => `${pre}<span class="math">${terms(e)}</span>`);
  // the book's schedule shorthand r1(X); w2(Y); c1; a2 → r₁(X) …; c and a only next to read/write operations
  if (/\b[rw]\d\([A-Z]\)/.test(text)) {
    s = s.replace(/\b([rw])(\d)\(([A-Z])\)/g, '<span class="math"><var>$1</var><sub>$2</sub>(<var>$3</var>)</span>')
      .replace(/(^|[\s;(])([ca])(\d)(?=[\s;.,)]|$)/g, '$1<span class="math"><var>$2</var><sub>$3</sub></span>');
  }
  s = s.replace(/(^|[^\w>])(\d+\^\d+)/g, (m, pre, e) => `${pre}<span class="math">${terms(e)}</span>`);
  return s;
}

let busy = false;
export function mathify(root) {
  if (busy || !root) return;
  busy = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!TRIGGER.test(n.data)) continue;
      const el = n.parentElement;
      if (!el || el.closest(SKIP)) continue;
      nodes.push(n);
    }
    for (const n of nodes) {
      const html = convert(n.data);
      if (html === esc(n.data)) continue;
      const t = document.createElement("template");
      t.innerHTML = html;
      n.replaceWith(t.content);
    }
  } finally { busy = false; }
}

/** Convert now and keep converting what widgets add later. */
export function watchMath(root) {
  mathify(root);
  let pending = false;
  new MutationObserver(() => {
    if (busy || pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; mathify(root); });
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
