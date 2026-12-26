const test = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const os = require('node:os');
const path = require('path');
const WebSocket = require('ws');
const { startServer, isExtensionRequest } = require('../src/server');

test('token is only given to browser extensions', () => {
  const host = '127.0.0.1:47823';
  // Captured from the real extension in Edge and Helium, and in Zen (based on Firefox): no Origin header.
  assert.equal(isExtensionRequest({ host, 'sec-fetch-site': 'none', 'sec-fetch-mode': 'cors' }), true);
  assert.equal(isExtensionRequest({ host, 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' }), true);
  assert.equal(isExtensionRequest({ host, origin: 'chrome-extension://abc' }), true);
  // Web pages, with and without CORS, and a URL opened in a tab.
  assert.equal(isExtensionRequest({ host, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' }), false);
  assert.equal(isExtensionRequest({ host, 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' }), false);
  assert.equal(isExtensionRequest({ host, 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate' }), false);
  assert.equal(isExtensionRequest({ host }), false);
  // A website whose name was pointed at 127.0.0.1.
  assert.equal(isExtensionRequest({ host: 'evil.example:47823', 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' }), false);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EXTENSION = { Origin: 'chrome-extension://test' };
const getToken = async (port) => (await fetch(`http://127.0.0.1:${port}/token`, { headers: EXTENSION })).text();

async function withServer(port, run) {
  const reports = [];
  const server = startServer({ port, tokenFile: path.join(os.tmpdir(), 'disappointed-test-token'), extensionVersion: '1', onReport: (r) => reports.push(r) });
  await sleep(100);
  try { await run(reports, server); } finally { server.close(); }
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

test('with several browsers, only the one in front is heard', () => withServer(47833, async (reports, server) => {
  let inFront = 'https://a.example/';
  const browser = async (url, origin) => {
    const ws = new WebSocket(`ws://127.0.0.1:47833/ws?version=1&token=${await getToken(47833)}`, { headers: { Origin: origin } });
    ws.on('message', (data) => { if (JSON.parse(data).type === 'report-now' && inFront === url) ws.send(JSON.stringify({ type: 'report', url })); });
    await new Promise((r) => ws.on('open', r));
    return ws;
  };
  const all = [await browser('https://a.example/', 'chrome-extension://a'), await browser('https://b.example/', 'moz-extension://b')];
  await server.requestReport(500);
  inFront = 'https://b.example/';
  await server.requestReport(500);
  inFront = 'a browser without the extension';
  await server.requestReport(200);
  assert.deepEqual(reports.map((r) => r.url), ['https://a.example/', 'https://b.example/']);
  all.forEach((ws) => ws.terminate());
}));
