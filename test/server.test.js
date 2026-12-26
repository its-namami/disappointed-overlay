const test = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const os = require('node:os');
const path = require('path');
const WebSocket = require('ws');
const { startServer, isExtensionRequest } = require('../src/server');

test('token is only given to browser extensions', () => {
  // Captured from the real extension in Edge and Helium: no Origin header.
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'none', 'sec-fetch-mode': 'cors' }), true);
  assert.equal(isExtensionRequest({ origin: 'chrome-extension://abc' }), true);
  // Web pages, with and without CORS, and a URL opened in a tab.
  assert.equal(isExtensionRequest({ origin: 'https://evil.example', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' }), false);
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' }), false);
  assert.equal(isExtensionRequest({ 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate' }), false);
  assert.equal(isExtensionRequest({}), false);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EXTENSION = { Origin: 'chrome-extension://test' };
const getToken = async (port) => (await fetch(`http://127.0.0.1:${port}/token`, { headers: EXTENSION })).text();

async function withServer(port, run) {
  const reports = [];
  const server = startServer({ port, tokenFile: path.join(os.tmpdir(), 'disappointed-test-token'), extensionVersion: '1', onReport: (r) => reports.push(r) });
  await sleep(100);
  try { await run(reports); } finally { server.close(); }
}

test('a malformed address cannot crash the app', () => withServer(47831, async () => {
  // Any website can open a WebSocket to an address like ws://127.0.0.1:47823//
  const socket = net.connect(47831, '127.0.0.1');
  socket.on('error', () => {});
  socket.write('GET // HTTP/1.1\r\nHost: x\r\nOrigin: https://evil.example\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');
  await sleep(200);
  socket.destroy();
  assert.ok(await getToken(47831));
}));

test('malformed messages are ignored', () => withServer(47832, async (reports) => {
  const open = async () => {
    const ws = new WebSocket(`ws://127.0.0.1:47832/ws?version=1&token=${await getToken(47832)}`, { headers: EXTENSION });
    ws.on('error', () => {});
    await new Promise((r) => ws.on('open', r));
    return ws;
  };
  const ws = await open();
  for (const bad of ['null', '5', '[]', '{', '{"type":"report","url":5}']) ws.send(bad);
  const big = await open();
  big.send('x'.repeat(1000000)); // far more than a report needs
  const broken = await open();
  broken._socket.write(Buffer.from([0xff, 0xff, 0xff, 0xff])); // not a valid WebSocket frame
  await sleep(300);
  assert.equal(big.readyState, WebSocket.CLOSED);
  ws.send(JSON.stringify({ type: 'report', url: 'https://example.com/' }));
  await sleep(100);
  assert.equal(reports.length, 1);
  [ws, big, broken].forEach((c) => c.terminate());
}));