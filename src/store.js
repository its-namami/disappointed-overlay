'use strict';
const fs = require('fs');
const path = require('path');
const { STARTER_QUOTES } = require('./starter-quotes');
const { LANGUAGES } = require('./ui/strings');

const STARTER_VERSION = 2;

const BAD_APPS = { win32: ['steam.exe', 'discord.exe'], linux: ['steam', 'discord'], darwin: ['Steam', 'Discord'] };

const DEFAULTS = {
  onboarded: false,
  language: 'en', // en | de | ja | custom: sets both the interface and the quotes
  exclusions: [],
  quotes: STARTER_QUOTES,
  starterVersion: STARTER_VERSION,
  badApps: BAD_APPS[process.platform] || [],
  badSites: ['reddit.com', 'twitter.com', 'x.com', 'instagram.com', 'tiktok.com'],
  goodChannels: [],
  unknownChannelBlock: true,
  minMinutes: 3,
  maxMinutes: 50,
  overlayDurationSec: 8,
  placement: 'default', // default | cursor | center
  cooldownSec: 60,
  startOnLogin: false
};

// Settings saved by the first version: move self-added languages to "custom"
// and add the new starter quotes next to the user's own.
function upgrade(saved) {
  if (!saved.quotes || saved.starterVersion >= STARTER_VERSION) return saved;
  const known = (language) => (LANGUAGES[language] ? language : 'custom');
  const quotes = saved.quotes.map((q) => ({ ...q, language: known(q.language) }));
  const texts = new Set(quotes.map((q) => q.text));
  const { languages, ...rest } = saved;
  return {
    ...rest,
    language: known(saved.language || 'en'),
    quotes: [...quotes, ...STARTER_QUOTES.filter((q) => !texts.has(q.text))],
    starterVersion: STARTER_VERSION
  };
}

function createStore(dir) {
  const file = path.join(dir, 'settings.json');
  let data = { ...DEFAULTS };
  try { data = { ...DEFAULTS, ...upgrade(JSON.parse(fs.readFileSync(file, 'utf8'))) }; } catch {}
  const save = () => fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return {
    get: () => data,
    set(patch) { data = { ...data, ...patch }; save(); return data; }
  };
}

module.exports = { createStore, upgrade, DEFAULTS };
