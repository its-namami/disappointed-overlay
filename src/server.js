// Localhost-only bridge for the browser extension.
// - HTTP GET /token : returns the per-launch token, only to browser extensions.
// - WS /ws?token=…  : extension pushes {type:'report', url, channel, channelId, handle}.
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const { WebSocketServer } = require('ws');

const PORT = 47823;
const isLocal = (addr) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(addr);
const isExtOrigin = (o) => /^(chrome-extension|extension|moz-extension):\/\//.test(o || '');

// Browsers send no Origin on an extension's GET request. They do send Sec-Fetch-* headers,
// which web pages cannot change. For an extension, the site is "none" (Chrome, Edge) or
// "same-origin" (Firefox). A page's request is "cross-site", and opening the URL in a tab
// is "navigate", not "cors". The Host check stops websites whose name points to this computer.
function isExtensionRequest(headers) {
  if (!/^127\.0\.0\.1:\d+$/.test(headers.host || '')) return false;
  if (headers.origin) return isExtOrigin(headers.origin);
  return ['none', 'same-origin'].includes(headers['sec-fetch-site']) && headers['sec-fetch-mode'] === 'cors';
}

function startServer({ tokenFile, onReport, extensionVersion, port = PORT }) {
  const token = crypto.randomBytes(24).toString('hex');
  try { fs.writeFileSync(tokenFile, token); } catch {}
  const clients = new Map(); // connection -> extension version
  const waiting = []; // checks waiting for a fresh report
  const text = (value) => String(value || '').slice(0, 200);

  const server = http.createServer((req, res) => {
    if (!isLocal(req.socket.remoteAddress)) { res.writeHead(403).end(); return; }
    if (req.url === '/token' && isExtensionRequest(req.headers)) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(token);
      return;
    }
    res.writeHead(404).end();
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); // the other side may hang up at any time
    const u = URL.parse(req.url, 'http://127.0.0.1'); // null if malformed: any website can send that
    if (!u || !isLocal(req.socket.remoteAddress) || u.pathname !== '/ws' || u.searchParams.get('token') !== token || !isExtOrigin(req.headers.origin)) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, u.searchParams.get('version')));
  });

  wss.on('connection', (ws, version) => {
    clients.set(ws, version);
    ws.on('error', () => {}); // broken or oversized message: ws closes the connection
    ws.on('message', (data) => {
      let msg; try { msg = JSON.parse(data); } catch { return; }
      if (!msg) return;
      if (msg.type === 'report' && typeof msg.url === 'string') {
        onReport({ url: msg.url.slice(0, 2048), channel: text(msg.channel || 'unknown'), channelId: text(msg.channelId), handle: text(msg.handle), time: Date.now() });
        waiting.splice(0).forEach((done) => done());
      }
      if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
    });
    ws.on('close', () => clients.delete(ws));
    ws.send(JSON.stringify({ type: 'hello' }));
  });

  server.on('error', (e) => console.error('bridge server error', e.message));
  server.listen(port, '127.0.0.1');
  // Ask for the current tab. Resolves on the next report, or after a timeout.
  function requestReport(timeoutMs = 4000) {
    if (!clients.size) return Promise.resolve();
    return new Promise((resolve) => {
      waiting.push(resolve);
      setTimeout(resolve, timeoutMs);
      for (const ws of clients.keys()) ws.send(JSON.stringify({ type: 'report-now' }));
    });
  }

  // Browsers keep running the old extension code until it is reloaded.
  const isOutdated = () => [...clients.values()].some((version) => version !== extensionVersion);

  return { requestReport, isConnected: () => clients.size > 0, isOutdated, close: () => server.close() };
}

module.exports = { startServer, isExtensionRequest, PORT };
