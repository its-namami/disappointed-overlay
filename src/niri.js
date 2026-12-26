// Linux support, for the niri window manager only.
'use strict';
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

// niri answers one line of JSON per request: https://github.com/YaLTeR/niri/wiki/IPC
function ask(request) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(process.env.NIRI_SOCKET || '');
    let answer = '';
    socket.setTimeout(2000, () => socket.destroy(new Error('niri did not answer')));
    socket.on('error', reject);
    socket.on('connect', () => socket.write(JSON.stringify(request) + '\n'));
    socket.on('data', (data) => {
      answer += data;
      if (!answer.includes('\n')) return;
      socket.destroy();
      try { resolve(JSON.parse(answer).Ok[request]); } catch (e) { reject(e); }
    });
    socket.on('close', () => reject(new Error('niri closed the connection')));
  });
}

async function getForeground() {
  const win = await ask('FocusedWindow');
  return win && { process: win.app_id || '', title: win.title || '', pid: win.pid };
}

// Only Quickshell can draw above fullscreen windows, Electron can't.
// Returns a function that closes the overlay. onFail runs if Quickshell is missing or broken.
function openOverlay({ quote, hint, placement, seconds }, onFail) {
  // Inside the packaged app, other programs can only read unpacked files.
  const qml = path.join(__dirname, 'ui', 'overlay.qml').replace('app.asar', 'app.asar.unpacked');
  let child = null, closed = false;
  const fail = () => { if (!closed) { closed = true; onFail(); } };

  ask('FocusedOutput').catch(() => null).then((output) => {
    if (closed) return;
    const env = {
      ...process.env,
      NUDGE_QUOTE: quote, NUDGE_HINT: hint, NUDGE_PLACEMENT: placement, NUDGE_SECONDS: String(seconds),
      NUDGE_SCREEN: output ? output.name : ''
    };
    delete env.LD_LIBRARY_PATH; // the AppImage sets this for itself
    child = spawn('qs', ['-p', qml], { env, stdio: 'ignore' });
    child.on('error', fail);
    child.on('exit', (code) => { if (code) fail(); });
  });
  return () => { closed = true; if (child) child.kill(); };
}

module.exports = { getForeground, openOverlay };
