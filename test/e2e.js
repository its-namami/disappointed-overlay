// Tests the running app with a fake extension: npm run test:app
// Uses the built app from dist/ if there is one, otherwise the source code.
// It has its own port and an empty profile, so your own app and settings are not touched.
// To keep screenshots: node test/e2e.js <folder>
'use strict';
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const { getForeground } = require('../src/foreground');
const { startFakeNiri } = require('./fake-niri');

let BRIDGE = ''; // address of the app under test
const EXTENSION = { Origin: 'chrome-extension://e2e-test' };
// Real browsers send no Origin on this request, only Sec-Fetch-* headers.
const TOKEN_HEADERS = { 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'cors' };
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'disappointed-test-'));
const outDir = process.argv[2];
const LINUX = process.platform === 'linux';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0, app = null;

// A port stays blocked for a while after use, so every test takes a new one.
function freePort() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(String(port)));
    });
  });
}

async function startApp() {
  const port = await freePort();
  BRIDGE = '127.0.0.1:' + port;
  const root = path.join(__dirname, '..');
  const arm = process.arch === 'arm64';
  const built = path.join(root, 'dist', ...{
    linux: [arm ? 'linux-arm64-unpacked' : 'linux-unpacked', 'disappointed-overlay'],
    darwin: [arm ? 'mac-arm64' : 'mac', 'Disappointed Overlay.app', 'Contents', 'MacOS', 'Disappointed Overlay'],
    win32: ['win-unpacked', 'Disappointed Overlay.exe']
  }[process.platform]);
  const useBuilt = fs.existsSync(built);
  console.log('INFO testing', useBuilt ? 'the built app' : 'the source code');
  const args = ['--remote-debugging-port=0', '--user-data-dir=' + profile];
  app = spawn(useBuilt ? built : require('electron'), useBuilt ? args : [root, ...args], { env: { ...process.env, DISAPPOINTED_PORT: port }, stdio: 'ignore' });
}

// Waits until the app is really closed, so that the next test can start right away.
async function finish(code) {
  const closed = () => app.exitCode !== null || app.signalCode !== null;
  if (app && !closed()) {
    app.kill();
    if (!(await waitFor(closed, 10000))) app.kill('SIGKILL');
  }
  process.exit(code);
}

function check(name, ok, detail = '') {
  if (!ok) failures++;
  console.log(ok ? 'PASS' : 'FAIL', name, detail);
}

// GitHub's machines can be very slow, so wait for results instead of guessing how long they take.
async function waitFor(fn, timeoutMs = 60000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const value = await fn();
    if (value) return value;
    await sleep(200);
  }
  return null;
}

async function findPage(file) {
  try {
    const [debugPort] = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n');
    const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    return pages.find((p) => p.url.includes(file)) || null;
  } catch { return null; }
}

// The quote on screen, or null. On Linux the overlay is a Quickshell process instead of a page.
async function shownQuote() {
  if (!LINUX) {
    const page = await findPage('overlay.html');
    return page && new URL(page.url).searchParams.get('q');
  }
  for (const pid of fs.readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
    try {
      if (!fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('ui/overlay.qml')) continue;
      return fs.readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').find((v) => v.startsWith('NUDGE_QUOTE=')).slice(12);
    } catch {} // not ours, or already gone
  }
  return null;
}

async function attach(page) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  let id = 0;
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const myId = ++id;
    const timeout = setTimeout(() => reject(new Error(method + ' timed out')), 30000);
    const onMessage = (data) => {
      const msg = JSON.parse(data);
      if (msg.id !== myId) return;
      clearTimeout(timeout);
      ws.off('message', onMessage);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    };
    ws.on('message', onMessage);
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
  return {
    async run(expression) {
      const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    },
    // Key events go through the page's own key handlers, like real typing.
    async type(selector, text) {
      await this.run(`document.querySelector('${selector}').focus()`);
      for (const key of text) {
        await call('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key });
        await call('Input.dispatchKeyEvent', { type: 'keyUp', key });
      }
      return this.run(`document.querySelector('${selector}').value`);
    },
    async screenshotFull(name) {
      if (!outDir) return;
      const { cssContentSize: size } = await call('Page.getLayoutMetrics');
      const r = await call('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
      fs.writeFileSync(path.join(outDir, name), Buffer.from(r.data, 'base64'));
    },
    async screenshot(name) {
      if (!outDir) return;
      const r = await call('Page.captureScreenshot');
      fs.writeFileSync(path.join(outDir, name), Buffer.from(r.data, 'base64'));
    }
  };
}

function connectFake(token, version = require('../extension/manifest.json').version) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://${BRIDGE}/ws?token=${token}&version=${version}`, { headers: EXTENSION });
    ws.on('open', () => resolve(ws));
    ws.on('error', () => resolve(null));
  });
}

(async () => {
  if (LINUX && !process.env.NIRI_SOCKET) await startFakeNiri(profile); // on GitHub
  await startApp();
  const page = await waitFor(() => findPage('settings.html'));
  check('app starts and opens onboarding', !!page);
  if (!page) return finish(1);
  const ui = await attach(page);
  const visible = (sel) => ui.run(`!!document.querySelector('${sel}')?.offsetParent`);
  await waitFor(() => visible('[data-step=language]'));

  // Bridge access rules
  check('token refused without extension origin', (await fetch(`http://${BRIDGE}/token`)).status === 404);
  check('wrong token rejected', (await connectFake('wrong')) === null);
  const token = await (await fetch(`http://${BRIDGE}/token`, { headers: TOKEN_HEADERS })).text();

  // Onboarding
  await ui.screenshot('1-language.png');
  await ui.run(`document.querySelector('[data-step=language] [data-next]').click()`);
  await waitFor(() => visible('[data-step=exclusions]'));
  await ui.screenshot('2-exclusions.png');
  await ui.run(`document.querySelector('[data-step=exclusions] [data-next]').click()`);
  await ui.run(`document.querySelector('#ob-installed').click()`);
  check('spinner shown', await visible('#ob-wait'));
  const started = Date.now();
  check('timeout message without extension', await waitFor(() => visible('#ob-fail')), `after ${Math.round((Date.now() - started) / 1000)} s`);
  await ui.screenshot('3-timeout.png');

  await ui.run(`document.querySelector('#ob-retry').click()`);
  const ext = await connectFake(token);
  check('fake extension connects', !!ext);
  check('retry advances after connection', await waitFor(() => visible('[data-step=first]')));
  check('first sample shows overlay', !!(await waitFor(shownQuote)));
  await waitFor(() => ui.run(`document.querySelector('#ob-result').textContent !== STRINGS.en.runningSample`));
  console.log('INFO first sample:', await ui.run(`document.querySelector('#ob-result').textContent`));
  await ui.run(`document.querySelector('#ob-finish').click()`);
  check('settings show Connected', await waitFor(() => ui.run(`document.querySelector('#ext-status').textContent === 'Extension: Connected'`)));
  await ui.screenshot('4-settings.png');

  const files = await ui.run('api.extensionPaths()');
  check('extension files exist', fs.existsSync(path.join(files.chromium, 'manifest.json')) && fs.existsSync(files.firefox));

  // A browser that still runs old extension code is pointed out
  const old = await connectFake(token, '0.1.0');
  check('outdated extension is reported', await waitFor(() => visible('#outdated')));
  await ui.screenshot('4-outdated.png');
  old.close();
  check('warning goes away', await waitFor(async () => !(await visible('#outdated'))));

  // The settings window never leaves the app's own page
  await ui.run(`setTimeout(() => (location.href = 'https://example.com/')); true`);
  await sleep(1500);
  check('leaving the page is blocked', (await ui.run('location.protocol')) === 'file:');
  check('popups are blocked', await ui.run(`window.open('https://example.com/') === null`));

  // Every kind of text box accepts typing
  for (const box of ['[data-list=badApps] input', '[data-list=badSites] input', '[data-list=goodChannels] input', '.new-text', '.new-cats']) {
    check('typing works in ' + box, (await ui.type(box, 'abc.exe')) === 'abc.exe');
  }
  await ui.run(`document.querySelectorAll('[data-list=badApps] input')[1].value = 'two.exe'`);
  await ui.run(`document.querySelector('[data-list=badApps] .add button').click()`);
  check('several entries added at once', await waitFor(() => ui.run(`api.getSettings().then((s) => s.badApps.includes('abc.exe') && s.badApps.includes('two.exe'))`)));

  // YouTube has its own section and is refused in the bad sites list
  await ui.run(`document.querySelectorAll('[data-list=badSites] input').forEach((i) => (i.value = ''))`);
  await ui.type('[data-list=badSites] input', 'www.youtube.com');
  await ui.run(`document.querySelector('[data-list=badSites] .add button').click()`);
  check('youtube refused in bad sites', (await waitFor(() => visible('[data-list=badSites] .warning'))) && !(await ui.run(`api.getSettings().then((s) => s.badSites.join())`)).includes('youtube'));
  await ui.screenshotFull('5-youtube.png');

  // One language choice sets the interface and the quotes
  const choose = async (code, label, rows) => {
    await ui.run(`(() => { const s = document.querySelector('#language'); s.value = '${code}'; s.dispatchEvent(new Event('change')); })()`);
    const done = await waitFor(() => ui.run(`S.language === '${code}' && document.querySelector('[data-t=testOverlay]').textContent === '${label}' && document.querySelectorAll('#quotes tbody tr').length === ${rows}`));
    check('language ' + code, done, rows + ' quotes');
    await ui.screenshotFull(`6-${code}.png`);
  };
  await choose('de', 'Overlay testen', 70);
  await choose('ja', '表示テスト', 70);
  await choose('custom', 'Test overlay', 0);
  await ui.type('.new-text', 'My own quote');
  await ui.run(`document.querySelector('#add-quotes').click()`);
  check('custom quote added', await waitFor(() => ui.run(`document.querySelectorAll('#quotes tbody tr').length === 1`)));
  await ui.run('api.testOverlay()');
  check('custom overlay uses own quote', !!(await waitFor(async () => (await shownQuote()) === 'My own quote')));
  await choose('en', 'Test overlay', 70);
  await ui.run('api.setSettings({ cooldownSec: 0 })');

  // Real foreground window -> decision -> overlay
  const fg = await getForeground();
  console.log('INFO foreground:', fg && fg.process);
  if (fg && fg.process) {
    await ui.run(`api.setSettings({ badApps: ${JSON.stringify([fg.process])} })`);
    const result = await ui.run('api.sampleNow()');
    check('sample hits foreground app', result.hit, result.reason);
    check('sample shows overlay', !!(await waitFor(shownQuote)));
  }

  // Overlay
  const gone = async () => !(await shownQuote());
  await ui.run('api.setSettings({ overlayDurationSec: 3 })');
  await ui.run('api.testOverlay()');
  check('test overlay appears', !!(await waitFor(shownQuote)));
  await sleep(1000);
  // Both windows share a process, so compare window titles rather than pids.
  const after = await getForeground();
  check('overlay does not take focus', fg?.title === after?.title, `"${fg && fg.title}" -> "${after && after.title}"`);
  check('overlay auto-dismisses', await waitFor(gone));

  if (!LINUX) { // clicking a Quickshell overlay has to be tried by hand
    await ui.run('api.setSettings({ overlayDurationSec: 300 })'); // so only the click can close it
    await ui.run('api.testOverlay()');
    const overlay = await attach(await waitFor(() => findPage('overlay.html')));
    const quote = () => overlay.run(`document.querySelector('#q').textContent`).catch(() => null);
    check('overlay has a quote', !!(await waitFor(quote)));
    await overlay.screenshot('5-overlay.png');
    overlay.run('document.body.click()').catch(() => {}); // the page closes, so it may never answer
    check('click dismisses overlay', await waitFor(gone));
  }

  // Disconnect
  if (ext) ext.close();
  check('disconnect detected', await waitFor(async () => !(await ui.run('api.extStatus()')).connected));

  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  await finish(failures ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); return finish(1); });
