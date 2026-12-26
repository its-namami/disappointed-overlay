// Sensor only: reports the active tab's URL and YouTube channel to the local desktop app.
// No settings, no storage, no controls.
const HOST = '127.0.0.1:47823';
let ws = null;
let connected = false;
let connecting = false;
let latestReport = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- connection ----------
async function connect() {
  if (connecting || (ws && ws.readyState <= 1)) return;
  connecting = true;
  try {
    const res = await fetch('http://' + HOST + '/token');
    if (!res.ok) throw new Error('no token');
    const token = await res.text();
    ws = new WebSocket('ws://' + HOST + '/ws?token=' + encodeURIComponent(token) + '&version=' + chrome.runtime.getManifest().version);
    ws.onopen = () => { connected = true; reportActive(); };
    ws.onclose = () => { connected = false; ws = null; };
    ws.onerror = () => {};
    ws.onmessage = (e) => { if (JSON.parse(e.data).type === 'report-now') reportActive(); };
  } catch {
    connected = false;
  } finally {
    connecting = false;
  }
}

function send(obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

// ---------- YouTube channel ----------
// Runs inside the YouTube page, so it can only use what is defined in here.
// Returns {name, id, handle}, 'loading' if the page is not ready, or null if it has no channel.
function readChannel() {
  const handleFrom = (url) => (decodeURIComponent(url || '').match(/\/(@[^/?#]+)/) || [])[1] || '';
  const path = location.pathname;

  const videoId = path === '/watch'
    ? new URLSearchParams(location.search).get('v')
    : (path.match(/^\/(?:shorts|live)\/([^/]+)/) || [])[1];
  if (videoId) {
    const player = document.querySelector(path.startsWith('/shorts/') ? '#shorts-player' : '#movie_player');
    const responses = [player?.getPlayerResponse?.(), window.ytInitialPlayerResponse];
    // YouTube swaps videos without reloading, so make sure the data is for this video.
    const video = responses.find((r) => r?.videoDetails?.videoId === videoId);
    if (!video) return 'loading';
    return {
      name: video.videoDetails.author || '',
      id: video.videoDetails.channelId || '',
      handle: handleFrom(video.microformat?.playerMicroformatRenderer?.ownerProfileUrl)
    };
  }

  if (/^\/(@|channel\/|c\/|user\/)/.test(path)) {
    const page = document.querySelector('ytd-browse[page-subtype="channels"]:not([hidden])');
    const channel = page?.data?.metadata?.channelMetadataRenderer;
    const handle = handleFrom(path);
    const id = (path.match(/^\/channel\/([^/]+)/) || [])[1] || '';
    const isCurrent = channel
      && (!handle || handleFrom(channel.vanityChannelUrl).toLowerCase() === handle.toLowerCase())
      && (!id || channel.externalId === id);
    if (isCurrent) return { name: channel.title || '', id: channel.externalId || '', handle: handleFrom(channel.vanityChannelUrl) };
    return 'loading';
  }
  return null; // home, search, subscriptions...
}

async function getChannel(tabId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: readChannel }).catch(() => []);
    if (res && res.result !== 'loading') return res.result;
    await sleep(400);
  }
  return null;
}

// ---------- reporting ----------
async function reportActive() {
  const number = ++latestReport;
  // Stay quiet in the background, so a second browser cannot overwrite the active one.
  const win = await chrome.windows.getLastFocused().catch(() => null);
  if (!win || !win.focused) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (!tab || !tab.url) return;
  const isYouTube = /^https:\/\/([^/]+\.)?youtube\.com\//.test(tab.url);
  const channel = isYouTube ? await getChannel(tab.id) : null;
  if (number !== latestReport) return; // a newer report is on its way
  send({ type: 'report', url: tab.url, channel: channel?.name || 'unknown', channelId: channel?.id || '', handle: channel?.handle || '' });
}

chrome.tabs.onActivated.addListener(reportActive);
chrome.tabs.onUpdated.addListener((id, info, tab) => { if (tab.active && (info.url || info.status === 'complete')) reportActive(); });
chrome.windows.onFocusChanged.addListener((id) => { if (id !== chrome.windows.WINDOW_ID_NONE) reportActive(); });

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type !== 'status') return;
  connect().then(() => setTimeout(() => reply({ connected }), connected ? 0 : 600));
  return true;
});

// While connected: ping, and repeat the report so a long video does not go stale.
setInterval(() => { if (connected) { send({ type: 'ping' }); reportActive(); } }, 20000);
// While disconnected: retry often enough for the 20 s onboarding check.
setInterval(() => { if (!connected) connect(); }, 5000);
chrome.alarms.create('reconnect', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => connect());
chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(connect);
connect();
