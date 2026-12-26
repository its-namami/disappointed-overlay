// The page also works without this file: the download links then open the releases page.
'use strict';
const QUOTES = [ // from the app
  'Is this a break, or are you hiding?',
  'You already know what you should be doing.',
  'You are not even enjoying this.',
  'You did not decide to come here. You drifted.',
  'This is not research.',
  'Your goals called. They miss you.',
  'Future you would pay for this hour.',
  'Your mother is not angry. You know the rest.',
  'Your father still believes you are busy.',
  'You said "just five minutes" an hour ago.'
];
const show = document.querySelector('#show');
const overlay = document.querySelector('#overlay');
let next = 0, timer = null;

function hide() {
  clearTimeout(timer);
  if (document.activeElement === overlay) show.focus({ preventScroll: true });
  overlay.hidden = true;
}

show.hidden = false;
show.onclick = () => {
  hide();
  document.querySelector('#quote').textContent = QUOTES[next++ % QUOTES.length];
  void overlay.offsetWidth; // starts the animation again
  overlay.hidden = false;
  timer = setTimeout(hide, 8000);
};
overlay.onclick = hide;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

// Mark the visitor's system
const agent = navigator.userAgent;
const system = /Windows/.test(agent) ? 'windows' : /Macintosh/.test(agent) ? 'mac' : /Linux/.test(agent) && !/Android/.test(agent) ? 'linux' : '';
document.querySelector(`[data-system="${system}"]`)?.classList.add('yours');

// Link straight to the files of the newest version
fetch('https://api.github.com/repos/its-namami/disappointed-overlay/releases/latest')
  .then((response) => response.json())
  .then(({ assets }) => document.querySelectorAll('[data-file]').forEach((link) => {
    const file = assets.find(({ name }) => name.endsWith(link.dataset.file));
    if (file) link.href = file.browser_download_url;
  }))
  .catch(() => {});
