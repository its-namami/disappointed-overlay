const test = require('node:test');
const assert = require('node:assert');
const { isEligible, pickQuote, seededRng, categoryTree, FALLBACK } = require('../src/quotes');
const { STARTER_QUOTES } = require('../src/starter-quotes');
const { STRINGS, categoryLabel, categoryFromLabel } = require('../src/ui/strings');
const { decide, isChannel, nextDelayMs } = require('../src/decide');
const { DEFAULTS, upgrade } = require('../src/store');

test('exclusions apply to descendants only', () => {
  const mother = { categories: ['family/parents/mother'] };
  const kids = { categories: ['family/children'] };
  assert.equal(isEligible(mother, ['family']), false);
  assert.equal(isEligible(kids, ['family']), false);
  assert.equal(isEligible(mother, ['family/parents']), false);
  assert.equal(isEligible(kids, ['family/parents']), true);
  assert.equal(isEligible({ categories: ['parents/mother'] }, ['parents']), false);
  assert.equal(isEligible(mother, []), true);
});

test('pick falls back when nothing eligible', () => {
  const pool = [{ text: 'a', language: 'en', categories: ['x'] }];
  assert.equal(pickQuote(pool, 'en', ['x']), FALLBACK.en);
  assert.equal(pickQuote(pool, 'fr', []), FALLBACK.en);
  assert.equal(pickQuote(pool, 'en', [], seededRng(1)), 'a');
});

test('pick is roughly uniform', () => {
  const pool = ['a', 'b', 'c'].map((t) => ({ text: t, language: 'en', categories: [] }));
  const rng = seededRng(42), counts = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 3000; i++) counts[pickQuote(pool, 'en', [], rng)]++;
  for (const k in counts) assert.ok(counts[k] > 900 && counts[k] < 1100, JSON.stringify(counts));
});

test('category tree', () => {
  const tree = categoryTree(STARTER_QUOTES);
  const family = tree.find((n) => n.path === 'family');
  assert.ok(family.children.find((n) => n.path === 'family/parents').children.length === 2);
});

test('decide: apps, sites, youtube, stale data', () => {
  const s = { ...DEFAULTS, goodChannels: ['Fireship'] };
  const now = Date.now();
  const chrome = { process: 'chrome.exe' };
  const r = (url, channel, age = 0) => ({ url, channel, time: now - age });
  assert.equal(decide({ process: 'Steam.exe' }, null, { ...s, badApps: ['steam.exe'] }, now).hit, true);
  assert.equal(decide({ process: 'code.exe' }, r('https://reddit.com', ''), s, now).hit, false);
  assert.equal(decide(chrome, r('https://old.reddit.com/r/x', ''), s, now).hit, true);
  assert.equal(decide(chrome, r('https://old.reddit.com/r/x', '', 11 * 60000), s, now).hit, false);
  assert.equal(decide(chrome, null, s, now).reason, 'noBrowserData');
  assert.equal(decide(chrome, r('https://www.youtube.com/watch?v=1', 'Fireship'), s, now).hit, false);
  assert.equal(decide(chrome, r('https://www.youtube.com/watch?v=1', 'MrBeast'), s, now).hit, true);
  assert.equal(decide(chrome, r('https://www.youtube.com/', 'unknown'), s, now).hit, true);
  assert.equal(decide(chrome, r('https://www.youtube.com/', 'unknown'), { ...s, unknownChannelBlock: false }, now).hit, false);
  assert.equal(decide(chrome, r('https://github.com', ''), s, now).hit, false);
});

test('linux app ids work like process names', () => {
  const s = { ...DEFAULTS, badApps: ['steam'] };
  const report = { url: 'https://reddit.com', channel: '', time: Date.now() };
  assert.equal(decide({ process: 'steam' }, null, s).reason, 'badApp');
  assert.equal(decide({ process: 'helium' }, report, s).reason, 'badSite');
  assert.equal(decide({ process: 'org.chromium.Chromium' }, report, s).reason, 'badSite');
});

test('firefox counts as a browser', () => {
  const report = { url: 'https://reddit.com', channel: '', time: Date.now() };
  for (const fg of [{ process: 'firefox.exe' }, { process: 'org.mozilla.firefox' }, { process: 'Zen', id: 'app.zen-browser.zen' }]) {
    assert.equal(decide(fg, report, DEFAULTS).reason, 'badSite');
  }
});

test('mac apps match by name or bundle id', () => {
  const s = { ...DEFAULTS, badApps: ['Discord'] };
  const discord = { process: 'Discord', id: 'com.hnc.Discord' };
  assert.equal(decide(discord, null, s).reason, 'badApp');
  assert.equal(decide(discord, null, { ...s, badApps: ['com.hnc.Discord'] }).reason, 'badApp');
  const report = { url: 'https://reddit.com', channel: '', time: Date.now() };
  assert.equal(decide({ process: 'Brave Browser', id: 'com.brave.Browser' }, report, s).reason, 'badSite');
});

test('youtube channels match by link, handle, id or name', () => {
  const report = { url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw', channel: 'jawed', channelId: 'UC4QobU6STFB0P71PMvOGN5A', handle: '@jawed', time: Date.now() };
  for (const entry of ['jawed', 'Jawed', '@jawed', '@Jawed', 'UC4QobU6STFB0P71PMvOGN5A', 'https://www.youtube.com/@jawed/videos', 'youtube.com/channel/UC4QobU6STFB0P71PMvOGN5A?x=1']) {
    assert.ok(isChannel(entry, report), entry);
  }
  // Same name, different channel: only the name matches.
  const copycat = { ...report, channelId: 'UCxxxxxxxxxxxxxxxxxxxxxx', handle: '@jawed2' };
  for (const entry of ['@jawed', 'UC4QobU6STFB0P71PMvOGN5A', 'https://www.youtube.com/@jawed']) assert.ok(!isChannel(entry, copycat), entry);
});

test('the bad sites list does not affect youtube', () => {
  const s = { ...DEFAULTS, badSites: ['youtube.com'], goodChannels: ['@jawed'] };
  const report = { url: 'https://www.youtube.com/watch?v=1', channel: 'jawed', channelId: '', handle: '@jawed', time: Date.now() };
  assert.equal(decide({ process: 'chrome.exe' }, report, s).reason, 'goodChannel');
});

test('every check result has a text', () => {
  const src = require('fs').readFileSync(require.resolve('../src/decide'), 'utf8');
  for (const [, key] of src.matchAll(/'((?:no|bad|other|good|youtube)[A-Z]\w+)'/g)) assert.ok(STRINGS.en[key], key);
});

test('random delay within range', () => {
  for (let i = 0; i < 500; i++) {
    const d = nextDelayMs(3, 50);
    assert.ok(d >= 3 * 60000 && d <= 50 * 60000);
  }
});

test('every language has ten unique starter quotes per category', () => {
  const counts = {};
  for (const q of STARTER_QUOTES) { const k = q.language + ' ' + q.categories[0]; counts[k] = (counts[k] || 0) + 1; }
  assert.equal(Object.keys(counts).length, 21);
  assert.ok(Object.values(counts).every((n) => n === 10), JSON.stringify(counts));
  assert.equal(new Set(STARTER_QUOTES.map((q) => q.text)).size, 210);
  assert.ok(!STARTER_QUOTES.some((q) => q.language === 'custom'));
});

test('every interface language has the same texts', () => {
  for (const lang of ['de', 'ja']) assert.deepEqual(Object.keys(STRINGS[lang]), Object.keys(STRINGS.en));
});

test('category names translate both ways', () => {
  for (const lang of ['en', 'de', 'ja', 'custom']) {
    for (const q of STARTER_QUOTES) assert.equal(categoryFromLabel(categoryLabel(q.categories[0], lang), lang), q.categories[0]);
  }
  assert.equal(categoryFromLabel('Familie / Oma', 'de'), 'family/Oma');
});

test('old settings keep own quotes and gain the new ones', () => {
  const own = { text: 'mine', language: 'fr', categories: [] };
  const s = upgrade({ language: 'fr', languages: ['en', 'fr'], quotes: [own, STARTER_QUOTES[0]] });
  assert.equal(s.language, 'custom');
  assert.equal(s.quotes.length, 211);
  assert.equal(s.quotes[0].language, 'custom');
  assert.equal(upgrade(s), s);
});
