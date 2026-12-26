// Stands in for niri and Quickshell on GitHub's machines, which have neither.
'use strict';
const fs = require('fs');
const net = require('net');
const path = require('path');

const ANSWERS = {
  FocusedWindow: { id: 1, app_id: 'fake-app', title: 'Fake window', pid: 1 },
  FocusedOutput: { name: 'FAKE-1' }
};

async function startFakeNiri(dir) {
  const file = path.join(dir, 'niri.sock');
  const server = net.createServer((socket) => socket.on('data', (data) => {
    const request = JSON.parse(data);
    socket.write(JSON.stringify({ Ok: { [request]: ANSWERS[request] } }) + '\n');
  }));
  await new Promise((resolve) => server.listen(file, resolve));
  fs.writeFileSync(path.join(dir, 'qs'), '#!/bin/sh\nsleep "$NUDGE_SECONDS"\n', { mode: 0o755 });
  process.env.NIRI_SOCKET = file;
  process.env.PATH = dir + ':' + process.env.PATH;
}

module.exports = { startFakeNiri };
