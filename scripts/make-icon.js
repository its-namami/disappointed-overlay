// Turns src/ui/icon.svg into src/ui/icon.ico, icon.png and icon-mac.png. Run after changing the SVG: npm run icon
'use strict';
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const dir = path.join(__dirname, '..', 'src', 'ui');

// Runs in the page. 256 px is stored as PNG, smaller sizes as raw pixels.
function draw(svgUrl, size) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      resolve(size === 256 ? canvas.toDataURL('image/png').split(',')[1] : [...ctx.getImageData(0, 0, size, size).data]);
    };
    img.src = svgUrl;
  });
}

function drawMac(svgUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
      canvas.getContext('2d').drawImage(img, 100, 100, 824, 824);
      resolve(canvas.toDataURL('image/png').split(',')[1]);
    };
    img.src = svgUrl;
  });
}

// Classic icon bitmap: header, BGRA rows from bottom to top, then an empty mask.
function toBitmap(rgba, size) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // image and mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const from = (y * size + x) * 4, to = ((size - 1 - y) * size + x) * 4;
    pixels.set([rgba[from + 2], rgba[from + 1], rgba[from], rgba[from + 3]], to);
  }
  const mask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
  return Buffer.concat([header, pixels, mask]);
}

function buildIco(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size % 256, at); // 256 is stored as 0
    header.writeUInt8(size % 256, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  const svgUrl = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(dir, 'icon.svg')).toString('base64');
  const images = [];
  for (const size of SIZES) {
    const data = await win.webContents.executeJavaScript(`(${draw})(${JSON.stringify(svgUrl)}, ${size})`);
    images.push({ size, data: size === 256 ? Buffer.from(data, 'base64') : toBitmap(data, size) });
  }
  fs.writeFileSync(path.join(dir, 'icon.ico'), buildIco(images));
  fs.writeFileSync(path.join(dir, 'icon.png'), images.at(-1).data); // 256 px, for Linux
  // Mac icons are larger and have some space around them.
  const macIcon = await win.webContents.executeJavaScript(`(${drawMac})(${JSON.stringify(svgUrl)})`);
  fs.writeFileSync(path.join(dir, 'icon-mac.png'), Buffer.from(macIcon, 'base64'));
  app.exit(0);
});