const params = new URLSearchParams(location.search);
document.getElementById('q').textContent = params.get('q') || '';
document.getElementById('hint').textContent = params.get('hint') || '';
document.documentElement.lang = params.get('lang') || 'en';
document.addEventListener('click', () => window.api.dismissOverlay());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.api.dismissOverlay(); });
