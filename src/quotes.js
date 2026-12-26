// Quote pool logic: hierarchical category exclusions + uniform random pick.
'use strict';

const FALLBACK = {
  en: 'Is this what you meant to be doing?',
  de: 'Wolltest du gerade wirklich das tun?',
  ja: '本当に今これをしたかった？'
};

const norm = (p) => String(p).split('/').map((s) => s.trim()).filter(Boolean).join('/');

// "a/b/c" -> ["a", "a/b", "a/b/c"]
function ancestors(path) {
  const parts = norm(path).split('/');
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
}

// A category is excluded if it, or any of its ancestors, is in the exclusion set.
function isExcludedCategory(path, exclusions) {
  return ancestors(path).some((a) => exclusions.has(a));
}

function isEligible(quote, exclusionList) {
  const ex = new Set((exclusionList || []).map(norm));
  return !(quote.categories || []).some((c) => isExcludedCategory(c, ex));
}

function eligibleQuotes(pool, language, exclusions) {
  return pool.filter((q) => q.language === language && isEligible(q, exclusions));
}

function pickQuote(pool, language, exclusions, rng = Math.random) {
  const list = eligibleQuotes(pool, language, exclusions);
  if (!list.length) return FALLBACK[language] || FALLBACK.en;
  return list[Math.floor(rng() * list.length)].text;
}

// Build tree { name, path, children[] } from all category paths in the pool.
function categoryTree(pool) {
  const root = { name: '', path: '', children: [] };
  for (const q of pool) for (const c of q.categories || []) {
    let node = root;
    for (const p of ancestors(c)) {
      let child = node.children.find((n) => n.path === p);
      if (!child) { child = { name: p.split('/').pop(), path: p, children: [] }; node.children.push(child); }
      node = child;
    }
  }
  return root.children;
}

// Seedable RNG for tests (mulberry32).
function seededRng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = { FALLBACK, ancestors, isEligible, eligibleQuotes, pickQuote, categoryTree, seededRng, norm };
