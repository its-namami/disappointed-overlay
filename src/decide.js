// Pure sampling decision logic (testable without Electron).
'use strict';

const BROWSERS = [
  // Windows: process names
  'chrome.exe', 'msedge.exe', 'brave.exe', 'vivaldi.exe', 'opera.exe', 'chromium.exe',
  // Linux: app IDs, the second row is Flatpak
  'helium', 'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser', 'vivaldi-stable', 'opera',
  'com.google.chrome', 'org.chromium.chromium', 'com.microsoft.edge', 'com.brave.browser', 'com.vivaldi.vivaldi', 'com.opera.opera',
  // Mac: bundle IDs, Brave and Vivaldi are the same as on Flatpak
  'net.imput.helium', 'com.microsoft.edgemac', 'com.operasoftware.opera', 'com.operasoftware.operadeveloper', 'com.operasoftware.operagx',
  // Firefox and browsers based on it, on all systems
  'firefox.exe', 'zen.exe', 'librewolf.exe', 'waterfox.exe', 'floorp.exe',
  'firefox', 'firefox-developer-edition', 'firefox-nightly', 'zen', 'zen-browser', 'librewolf', 'waterfox', 'floorp',
  'org.mozilla.firefox', 'org.mozilla.firefoxdeveloperedition', 'org.mozilla.nightly', 'app.zen_browser.zen', 'app.zen-browser.zen',
  'io.gitlab.librewolf-community', 'org.mozilla.librewolf', 'net.waterfox.waterfox', 'one.ablaze.floorp', 'org.mozilla.floorp'
];
const STALE_MS = 10 * 60 * 1000;

function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

const hostMatches = (host, site) => {
  site = site.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
  return host === site || host.endsWith('.' + site);
};

// Macs report a name and an ID, the other systems only one of them (as process).
const namesOf = (fg) => [fg.process, fg.id].filter(Boolean).map((name) => name.toLowerCase());

const isBrowser = (fg) => !!fg && namesOf(fg).some((name) => BROWSERS.includes(name));

// A list entry can be a channel link, a channel ID (UC...), an @handle or a name.
function isChannel(entry, report) {
  let key = entry.trim();
  const link = key.match(/youtube\.com\/(?:(?:channel|c|user)\/)?([^/?#]+)/i);
  if (link) { try { key = decodeURIComponent(link[1]); } catch { key = link[1]; } }
  if (/^UC[\w-]{22}$/.test(key)) return key === report.channelId; // IDs are case-sensitive
  const same = (a, b) => !!b && a.toLowerCase() === b.trim().toLowerCase();
  return key.startsWith('@') ? same(key, report.handle) : same(key, report.channel);
}

// YouTube is judged by channel only, never by the bad sites list.
function decideYouTube(report, s) {
  const known = report.channelId || (report.channel && report.channel !== 'unknown');
  if (!known) return { hit: s.unknownChannelBlock, reason: 'youtubeNoChannel', detail: '' };
  const detail = [report.channel, report.handle, report.channelId].filter(Boolean).join(' · ');
  const good = s.goodChannels.some((entry) => isChannel(entry, report));
  return { hit: !good, reason: good ? 'goodChannel' : 'otherChannel', detail };
}

/**
 * @param fg      {process, id, title} | null
 * @param report  {url, channel, channelId, handle, time} | null   (last extension report)
 * @param s       settings
 * @returns {hit, reason, detail}   reason is a key in ui/strings.js
 */
function decide(fg, report, s, now = Date.now()) {
  if (!fg) return { hit: false, reason: 'noWindow', detail: '' };
  const proc = (fg.process || '').toLowerCase();
  if (s.badApps.some((a) => namesOf(fg).includes(a.toLowerCase()))) return { hit: true, reason: 'badApp', detail: proc };
  if (!isBrowser(fg)) return { hit: false, reason: 'otherApp', detail: proc };
  if (!report || now - report.time > STALE_MS) return { hit: false, reason: 'noBrowserData', detail: proc };

  const host = hostOf(report.url);
  if (hostMatches(host, 'youtube.com')) return decideYouTube(report, s);
  const bad = s.badSites.some((site) => hostMatches(host, site));
  return { hit: bad, reason: bad ? 'badSite' : 'otherSite', detail: host };
}

function nextDelayMs(minMin, maxMin, rng = Math.random) {
  const lo = Math.max(0.1, Math.min(minMin, maxMin)), hi = Math.max(minMin, maxMin);
  return Math.round((lo + rng() * (hi - lo)) * 60000);
}

module.exports = { decide, isBrowser, isChannel, nextDelayMs };
