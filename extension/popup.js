// Read-only status. No controls.
const el = document.getElementById('s');
chrome.runtime.sendMessage({ type: 'status' }, (res) => {
  const ok = !!(res && res.connected);
  el.textContent = ok ? 'Working — connected to desktop app' : 'Not connected';
  el.className = ok ? 'ok' : '';
});
