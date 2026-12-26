'use strict';
const $ = (sel) => document.querySelector(sel);
const EMPTY_ROWS = 3; // how many blank boxes each "add" form offers
let S = null;         // current settings

const t = (key) => {
  const texts = STRINGS[uiLanguage(S.language)];
  return texts[key + api.system] || texts[key];
};

async function save(patch) { S = await api.setSettings(patch); }

function make(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

function applyTexts() {
  document.documentElement.lang = uiLanguage(S.language);
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
}

function onEnter(input, action) {
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') action(); });
}

// ---------- exclusion tree (shared by onboarding and settings) ----------
async function renderTree(container) {
  const tree = await api.categoryTree();
  const excluded = new Set(S.exclusions);
  const build = (nodes, parentExcluded) => {
    const ul = make('ul');
    for (const n of nodes) {
      const cb = make('input', { type: 'checkbox', checked: excluded.has(n.path) || parentExcluded, disabled: parentExcluded });
      cb.onchange = async () => {
        const next = new Set(S.exclusions);
        if (cb.checked) {
          next.add(n.path);
          for (const p of [...next]) if (p.startsWith(n.path + '/')) next.delete(p); // parent covers children
        } else next.delete(n.path);
        await save({ exclusions: [...next] });
        renderTree(container);
      };
      const label = make('label', { className: parentExcluded ? 'disabled' : '' }, cb, ' ' + categoryLabel(n.name, S.language));
      const li = make('li', {}, label);
      if (n.children.length) li.append(build(n.children, parentExcluded || cb.checked));
      ul.append(li);
    }
    return ul;
  };
  container.replaceChildren(tree.length ? build(tree, false) : t('noCategories'));
}

// ---------- onboarding ----------
function showStep(name) {
  document.querySelectorAll('#onboarding section').forEach((s) => (s.hidden = s.dataset.step !== name));
}

function renderLanguageChoices() {
  $('#ob-langs').replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => {
    const radio = make('input', { type: 'radio', name: 'lang', value: code, checked: S.language === code });
    radio.onchange = async () => { await save({ language: code }); applyTexts(); };
    return make('label', {}, radio, ' ' + name);
  }));
}

async function showExclusions() {
  const tree = await api.categoryTree();
  if (!tree.length) return showStep('install'); // custom starts empty: nothing to exclude yet
  await renderTree($('#ob-tree'));
  showStep('exclusions');
}

function waitForExtension() {
  $('#ob-check').hidden = false; $('#ob-wait').hidden = false; $('#ob-fail').hidden = true;
  const started = Date.now();
  const poll = async () => {
    const st = await api.extStatus();
    if (st.connected) return onConnected();
    if (Date.now() - started >= 20000) { $('#ob-wait').hidden = true; $('#ob-fail').hidden = false; return; }
    setTimeout(poll, 2000);
  };
  poll();
}

function onConnected() {
  showStep('first');
  $('#ob-result').textContent = t('runningSample');
  setTimeout(async () => {
    const r = await api.sampleNow();
    // This window is in the foreground, so the sample rarely hits. Show the overlay anyway as a demo.
    if (!r.hit) await api.testOverlay();
    $('#ob-result').textContent = t(r.hit ? 'sampleHit' : 'sampleDemo');
  }, 1500);
}

async function finishOnboarding() { await api.finishOnboarding(); S = await api.getSettings(); startSettings(); }

function startOnboarding() {
  $('#onboarding').hidden = false;
  showStep('language');
  renderLanguageChoices();
  $('[data-step=language] [data-next]').onclick = showExclusions;
  $('[data-step=exclusions] [data-next]').onclick = () => showStep('install');
  $('#ob-none').onclick = async () => { await save({ exclusions: [] }); showStep('install'); };
  $('#ob-installed').onclick = waitForExtension;
  $('#ob-retry').onclick = waitForExtension;
  $('#ob-skip').onclick = finishOnboarding;
  $('#ob-finish').onclick = finishOnboarding;
}

// ---------- settings ----------
function renderList(el) {
  const key = el.dataset.list;
  const items = S[key].map((value) => {
    const del = make('button', { textContent: '×', title: t('remove') });
    del.onclick = async () => { await save({ [key]: S[key].filter((v) => v !== value) }); renderList(el); };
    return make('div', { className: 'item' }, value, del);
  });

  const inputs = Array.from({ length: EMPTY_ROWS }, () => make('input', { placeholder: t(el.dataset.example) }));
  const warning = make('p', { className: 'warning', textContent: t('youtubeInSites'), hidden: true });
  const addAll = async () => {
    const values = inputs.map((i) => i.value.trim()).filter(Boolean);
    if (!values.length) return;
    if (key === 'badSites' && values.some((v) => /(^|[/.])(youtube\.com|youtu\.be)/i.test(v))) {
      warning.hidden = false;
      return;
    }
    await save({ [key]: [...new Set([...S[key], ...values])] });
    renderList(el);
    el.querySelector('input').focus();
  };
  inputs.forEach((i) => onEnter(i, addAll));
  el.replaceChildren(...items, make('div', { className: 'add' }, ...inputs, warning, make('button', { textContent: t('add'), onclick: addAll })));
}

const showCategories = (paths) => paths.map((p) => categoryLabel(p, S.language)).join(', ');
const readCategories = (text) => text.split(/[,、，]/).map((c) => categoryFromLabel(c, S.language)).filter(Boolean);

function renderQuotes() {
  const rows = [];
  S.quotes.forEach((q, i) => {
    if (q.language !== S.language) return;
    const text = make('input', { value: q.text });
    const cats = make('input', { value: showCategories(q.categories) });
    const update = async () => {
      const quotes = S.quotes.slice();
      quotes[i] = { ...q, text: text.value, categories: readCategories(cats.value) };
      await save({ quotes });
      renderTree($('#tree'));
    };
    text.onchange = update; cats.onchange = update;
    const del = make('button', { textContent: t('remove') });
    del.onclick = async () => { await save({ quotes: S.quotes.filter((_, j) => j !== i) }); renderQuotes(); renderTree($('#tree')); };
    rows.push(make('tr', {}, make('td', {}, text), make('td', {}, cats), make('td', {}, del)));
  });
  $('#quotes tbody').replaceChildren(...rows);
  $('#quotes').hidden = !rows.length;
  $('#no-quotes').hidden = rows.length > 0;
}

function renderNewQuotes() {
  $('#new-quotes').replaceChildren(...Array.from({ length: EMPTY_ROWS }, () => {
    const text = make('input', { className: 'new-text', placeholder: t('newQuote') });
    const cats = make('input', { className: 'new-cats', placeholder: t('exampleCategories') });
    onEnter(text, addQuotes); onEnter(cats, addQuotes);
    return make('div', { className: 'new-quote' }, text, cats);
  }));
}

async function addQuotes() {
  const added = [...document.querySelectorAll('.new-quote')].map((row) => ({
    text: row.querySelector('.new-text').value.trim(),
    language: S.language,
    categories: readCategories(row.querySelector('.new-cats').value)
  })).filter((q) => q.text);
  if (!added.length) return;
  await save({ quotes: [...S.quotes, ...added] });
  renderQuotes(); renderNewQuotes(); renderTree($('#tree'));
  $('.scroll').scrollTop = $('.scroll').scrollHeight; // show the new quotes
  $('.new-text').focus();
}

function describeSample({ hit, reason, detail, time }) {
  const result = t(hit ? 'nudged' : 'notNudged');
  return `${t('lastCheck')} ${new Date(time).toLocaleTimeString()} – ${t(reason)}${detail ? ': ' + detail : ''} (${result})`;
}

async function refreshStatus() {
  const st = await api.extStatus();
  const el = $('#ext-status');
  el.textContent = t(st.outdated ? 'outdated' : st.connected ? 'connected' : 'notConnected');
  el.classList.toggle('ok', st.connected && !st.outdated);
  $('#outdated').hidden = !st.outdated;
  const { pausedUntil, lastSample } = await api.sampleInfo();
  $('#paused').textContent = pausedUntil > Date.now() ? t('pausedUntil') + ' ' + new Date(pausedUntil).toLocaleTimeString() : '';
  $('#last-check').textContent = lastSample ? describeSample(lastSample) : '';
}

// Everything that depends on the language.
function renderSettings() {
  applyTexts();
  document.querySelectorAll('[data-list]').forEach(renderList);
  renderQuotes();
  renderNewQuotes();
  renderTree($('#tree'));
  refreshStatus();
}

function startSettings() {
  $('#onboarding').hidden = true;
  $('#settings').hidden = false;

  for (const id of ['minMinutes', 'maxMinutes', 'overlayDurationSec', 'cooldownSec']) {
    $('#' + id).value = S[id];
    $('#' + id).onchange = (e) => { const v = parseFloat(e.target.value); if (v >= 0) save({ [id]: v }); };
  }
  for (const id of ['unknownChannelBlock', 'startOnLogin']) {
    $('#' + id).checked = S[id];
    $('#' + id).onchange = (e) => save({ [id]: e.target.checked });
  }
  if (api.system === 'Linux') $('#placement [value=cursor]').remove(); // niri doesn't say where the cursor is
  $('#placement').value = S.placement;
  $('#placement').onchange = (e) => save({ placement: e.target.value });

  $('#language').replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => new Option(name, code)));
  $('#language').value = S.language;
  $('#language').onchange = async (e) => { await save({ language: e.target.value }); renderSettings(); };

  $('#add-quotes').onclick = addQuotes;
  $('#test-overlay').onclick = () => api.testOverlay();
  $('#sample-now').onclick = () => setTimeout(() => api.sampleNow(), 3000); // time to switch windows
  renderSettings();
  setInterval(refreshStatus, 2000);
}

async function fillInstallSteps() {
  const paths = await api.extensionPaths();
  for (const box of document.querySelectorAll('.install-steps')) {
    box.append($('#install-steps').content.cloneNode(true));
    box.querySelectorAll('[data-path]').forEach((el) => (el.textContent = paths[el.dataset.path]));
    box.querySelectorAll('[data-open]').forEach((el) => (el.onclick = () => api[el.dataset.open]()));
  }
}

(async () => {
  S = await api.getSettings();
  await fillInstallSteps();
  applyTexts();
  if (S.onboarded) startSettings(); else startOnboarding();
})();
