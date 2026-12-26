// Which app is in front on a Mac? lsappinfo comes with macOS and needs no special permission.
'use strict';
const { execFile } = require('child_process');

const lsappinfo = (...args) => new Promise((resolve, reject) => {
  execFile('/usr/bin/lsappinfo', args, (error, out) => (error ? reject(error) : resolve(out)));
});

async function getForeground() {
  const app = (await lsappinfo('front')).trim();
  if (!app.startsWith('ASN')) return null;
  const info = await lsappinfo('info', '-only', 'name', '-only', 'bundleid', '-only', 'pid', app);
  const read = (key) => (info.match(new RegExp(`"${key}"="?([^"\\n]*)`)) || [])[1] || '';
  const name = read('LSDisplayName');
  return { process: name, id: read('CFBundleIdentifier'), title: name, pid: Number(read('pid')) };
}

module.exports = { getForeground };
