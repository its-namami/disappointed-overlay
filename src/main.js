'use strict';
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { app, BrowserWindow, Tray, Menu, Notification, dialog, ipcMain, nativeImage, screen, globalShortcut, shell } = require('electron');
const { createStore } = require('./store');
const { startServer, PORT } = require('./server');
const { getForeground } = require('./foreground');
const { openOverlay } = require('./niri');
const { decide, isBrowser, nextDelayMs } = require('./decide');
const { pickQuote, categoryTree } = require('./quotes');
const { STRINGS, uiLanguage } = require('./ui/strings');

const LINUX = process.platform === 'linux';
const MAC = process.platform === 'darwin';
const ICON = path.join(__dirname, 'ui', LINUX || MAC ? 'icon.png' : 'icon.ico');

// "npm start" and the installed app share one settings folder and one running instance.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'disappointed-overlay'));
if (LINUX) app.commandLine.appendSwitch('disable-accelerated-video-decode'); // unused here, and some GPU drivers print an error
if (MAC) app.setActivationPolicy('accessory'); // lives in the menu bar, not in the Dock
// Quotes load in a hidden window. Without this, a busy Mac gives that window so little time that they never show up.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.setAppUserModelId('local.disappointed.overlay');
if (!app.requestSingleInstanceLock()) app.quit();

// The windows only ever show our own pages: no links, dropped files, popups or permissions.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (e) => e.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.session.setPermissionRequestHandler((_c, _permission, answer) => answer(false));
});

let store, bridge, tray, settingsWin = null, overlayWin = null, closeOverlay = () => {};
let lastReport = null;          // only the latest report, in memory
let lastSample = null;          // only the latest result, in memory
let pausedUntil = 0, lastOverlayAt = 0, timer = null, nextAt = 0;

const ownFiles = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..');
// The browser needs a copy that stays: an AppImage gets a new temporary folder on every start,
// and a Mac's file dialog can't look inside an app.
const copyFiles = (LINUX || MAC) && app.isPackaged;
const filesDir = () => (copyFiles ? app.getPath('userData') : ownFiles);
const extensionDir = () => path.join(filesDir(), 'extension'); // Chromium browsers
const firefoxFile = () => path.join(filesDir(), 'firefox', 'disappointed-overlay.xpi');

const t = (key) => STRINGS[uiLanguage(store.get().language)][key];

// ---------- sampling ----------
function scheduleNext() {
  clearTimeout(timer);
  const s = store.get();
  const delay = nextDelayMs(s.minMinutes, s.maxMinutes);
  nextAt = Date.now() + delay;
  timer = setTimeout(() => { sample(); scheduleNext(); }, delay);
}

async function sample({ force = false } = {}) {
  const s = store.get();
  if (!force && Date.now() < pausedUntil) return { hit: false, reason: 'paused', detail: '' };
  if (!force && Date.now() - lastOverlayAt < s.cooldownSec * 1000) return { hit: false, reason: 'cooldown', detail: '' };
  const fg = await getForeground();
  if (isBrowser(fg)) {
    lastReport = null; // it may be from another browser
    await bridge.requestReport(); // only the browser in front answers, with the tab that is open right now
  }
  const result = decide(fg, lastReport, s);
  lastSample = { ...result, time: Date.now() };
  console.log('[sample]', fg && fg.process, '->', STRINGS.en[result.reason], result.detail);
  if (result.hit) showOverlay();
  return result;
}

// ---------- overlay ----------
function overlayPosition(w, h) {
  const s = store.get();
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const wa = display.workArea;
  if (s.placement === 'center') return { x: wa.x + (wa.width - w) / 2, y: wa.y + (wa.height - h) / 2 };
  if (s.placement === 'cursor') {
    const onScreen = screen.getAllDisplays().some((d) => {
      const b = d.bounds; return cursor.x >= b.x && cursor.x < b.x + b.width && cursor.y >= b.y && cursor.y < b.y + b.height;
    });
    if (onScreen) {
      const x = Math.min(Math.max(cursor.x - w / 2, wa.x), wa.x + wa.width - w);
      const y = Math.min(Math.max(cursor.y + 20, wa.y), wa.y + wa.height - h);
      return { x, y };
    }
  }
  // default: bottom-center of the right half
  return { x: wa.x + wa.width * 0.75 - w / 2, y: wa.y + wa.height - h - 48 };
}

function showOverlay() {
  const s = store.get();
  hideOverlay();
  lastOverlayAt = Date.now();
  const quote = pickQuote(s.quotes, s.language, s.exclusions);
  if (LINUX) {
    const overlay = { quote, hint: t('dismiss'), placement: s.placement, seconds: s.overlayDurationSec };
    closeOverlay = openOverlay(overlay, () => new Notification({ title: 'Disappointed Overlay', body: quote, icon: ICON }).show());
    return;
  }
  const w = 460, h = 130;
  const { x, y } = overlayPosition(w, h);
  overlayWin = new BrowserWindow({
    x: Math.round(x), y: Math.round(y), width: w, height: h,
    frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true, focusable: false,
    resizable: false, movable: false, show: false, hasShadow: false,
    ...(MAC && { type: 'panel' }), // a panel can appear without activating the app
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  overlayWin.loadFile(path.join(__dirname, 'ui', 'overlay.html'), { query: { q: quote, lang: uiLanguage(s.language), hint: t('dismiss') } });
  const win = overlayWin;
  win.once('ready-to-show', () => {
    if (overlayWin !== win) return; // already closed again
    win.showInactive();
    setTimeout(() => { if (overlayWin === win) hideOverlay(); }, s.overlayDurationSec * 1000);
  });
  // Overlay is non-focusable, so Esc is caught globally while it is visible.
  globalShortcut.register('Escape', hideOverlay);
}

function hideOverlay() {
  if (LINUX) { closeOverlay(); return; }
  globalShortcut.unregister('Escape');
  if (overlayWin && !overlayWin.isDestroyed()) overlayWin.destroy();
  overlayWin = null;
}

// ---------- windows / tray ----------
function openSettings() {
  if (MAC) app.focus({ steal: true }); // menu bar apps otherwise open behind other windows
  if (settingsWin) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 880, height: 760, title: 'Disappointed Overlay', icon: ICON, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  settingsWin.loadFile(path.join(__dirname, 'ui', 'settings.html'));
  settingsWin.on('closed', () => { settingsWin = null; });
}

// At login the app can be faster than the desktop's tray, and an icon added too early never shows up.
async function trayReady() {
  if (!LINUX) return;
  const watcher = 'org.kde.StatusNotifierWatcher';
  const args = ['--user', 'get-property', watcher, '/StatusNotifierWatcher', watcher, 'IsStatusNotifierHostRegistered'];
  for (let i = 0; i < 60; i++) {
    const answer = await new Promise((resolve) => execFile('busctl', args, (_e, out) => resolve(out || '')));
    if (answer.includes('true')) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

function menuBarIcon() {
  const large = nativeImage.createFromPath(ICON);
  const icon = large.resize({ width: 18, quality: 'best' });
  icon.addRepresentation({ scaleFactor: 2, dataURL: large.resize({ width: 36, quality: 'best' }).toDataURL() });
  return icon;
}

function createTray() {
  tray = new Tray(MAC ? menuBarIcon() : ICON);
  if (!MAC) tray.on('click', openSettings); // on a Mac, a click opens the menu
  updateTray();
}

function updateTray() {
  if (!tray) return;
  const paused = Date.now() < pausedUntil;
  tray.setToolTip(paused ? `Disappointed Overlay (${t('trayPaused')})` : 'Disappointed Overlay');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t('openSettings'), click: openSettings },
    paused
      ? { label: t('trayResume'), click: () => { pausedUntil = 0; updateTray(); } }
      : { label: t('trayPause'), click: () => { pausedUntil = Date.now() + 30 * 60000; updateTray(); setTimeout(updateTray, 30 * 60000 + 500); } },
    { type: 'separator' },
    { label: t('trayQuit'), click: () => app.quit() }
  ]));
}

// Only the built app starts on login: with "npm start" Windows would launch a bare electron.exe.
function applyStartOnLogin() {
  if (!app.isPackaged || process.env.DISAPPOINTED_PORT) return; // tests leave your login settings alone
  const { startOnLogin } = store.get();
  if (!LINUX) { app.setLoginItemSettings({ openAtLogin: startOnLogin }); return; }
  const file = path.join(app.getPath('appData'), 'autostart', 'disappointed-overlay.desktop');
  const wanted = startOnLogin ? `[Desktop Entry]\nType=Application\nName=Disappointed Overlay\nExec="${process.env.APPIMAGE || process.execPath}"\n` : '';
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (wanted === current) return;
  if (wanted) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, wanted);
  } else fs.rmSync(file);
  // systemd can keep running after you log out, so tell it to read the startup files again.
  execFile('systemctl', ['--user', 'daemon-reload'], () => {});
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('settings:get', () => store.get());
  ipcMain.handle('settings:set', (_e, patch) => {
    const s = store.set(patch);
    if ('startOnLogin' in patch) applyStartOnLogin();
    if ('minMinutes' in patch || 'maxMinutes' in patch) scheduleNext();
    if ('language' in patch) updateTray();
    return s;
  });
  ipcMain.handle('categories:tree', () => {
    const { quotes, language } = store.get();
    return categoryTree(quotes.filter((q) => q.language === language));
  });
  ipcMain.handle('ext:status', () => ({ connected: bridge.isConnected(), outdated: bridge.isOutdated() }));
  ipcMain.handle('ext:openFolder', () => shell.openPath(extensionDir()));
  ipcMain.handle('ext:showFirefoxFile', () => shell.showItemInFolder(firefoxFile()));
  ipcMain.handle('ext:paths', () => ({ chromium: extensionDir(), firefox: firefoxFile() }));
  ipcMain.handle('overlay:test', () => { showOverlay(); });
  ipcMain.handle('sample:now', () => sample({ force: true }));
  ipcMain.handle('sample:info', () => ({ pausedUntil, lastSample }));
  ipcMain.handle('onboarding:done', () => { store.set({ onboarded: true }); scheduleNext(); });
  ipcMain.on('overlay:dismiss', hideOverlay);
}

app.whenReady().then(() => {
  if (LINUX && !process.env.NIRI_SOCKET) {
    dialog.showErrorBox('Disappointed Overlay', 'On Linux, this app only works with the niri window manager.');
    app.exit(1);
    return;
  }
  if (copyFiles) for (const dir of ['extension', 'firefox']) fs.cpSync(path.join(ownFiles, dir), path.join(filesDir(), dir), { recursive: true });
  store = createStore(app.getPath('userData'));
  bridge = startServer({
    port: Number(process.env.DISAPPOINTED_PORT) || PORT, // tests use their own port
    tokenFile: path.join(app.getPath('userData'), 'token.txt'),
    onReport: (r) => { lastReport = r; },
    extensionVersion: require(path.join(extensionDir(), 'manifest.json')).version
  });
  registerIpc();
  applyStartOnLogin();
  trayReady().then(createTray);
  if (!store.get().onboarded) openSettings(); else scheduleNext();
});

app.on('second-instance', openSettings);
app.on('activate', () => { if (store) openSettings(); }); // opening the app again on a Mac
app.on('window-all-closed', (e) => { /* stay in tray */ });
app.on('will-quit', () => { hideOverlay(); globalShortcut.unregisterAll(); });
