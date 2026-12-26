// Which window is in front? On Windows via Win32 FFI (koffi, prebuilt — no compiler needed), on Linux via niri, on Macs via lsappinfo.
'use strict';
let api = null;

function load() {
  if (api) return api;
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  api = {
    GetForegroundWindow: user32.func('void* __stdcall GetForegroundWindow()'),
    GetWindowTextW: user32.func('int __stdcall GetWindowTextW(void* hWnd, _Out_ uint16_t* buf, int max)'),
    GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(void* hWnd, _Out_ uint32_t* pid)'),
    OpenProcess: kernel32.func('void* __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)'),
    QueryFullProcessImageNameW: kernel32.func('int __stdcall QueryFullProcessImageNameW(void* h, uint32_t flags, _Out_ uint16_t* buf, _Inout_ uint32_t* size)'),
    CloseHandle: kernel32.func('int __stdcall CloseHandle(void* h)')
  };
  return api;
}

const str = (buf, n) => Buffer.from(buf.buffer, 0, n * 2).toString('utf16le');

async function getForeground() {
  try {
    if (process.platform === 'linux') return await require('./niri').getForeground();
    if (process.platform === 'darwin') return await require('./mac').getForeground();
    const a = load();
    const hwnd = a.GetForegroundWindow();
    if (!hwnd) return null;
    const tbuf = new Uint16Array(512);
    const tlen = a.GetWindowTextW(hwnd, tbuf, 512);
    const pid = [0];
    a.GetWindowThreadProcessId(hwnd, pid);
    let proc = '';
    const h = a.OpenProcess(0x1000 /* QUERY_LIMITED_INFORMATION */, 0, pid[0]);
    if (h) {
      const pbuf = new Uint16Array(1024), size = [1024];
      if (a.QueryFullProcessImageNameW(h, 0, pbuf, size)) proc = str(pbuf, size[0]).split('\\').pop();
      a.CloseHandle(h);
    }
    return { process: proc, title: str(tbuf, tlen), pid: pid[0] };
  } catch (e) {
    console.error('foreground detection failed', e);
    return null;
  }
}

module.exports = { getForeground };
