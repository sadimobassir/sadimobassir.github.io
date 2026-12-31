// Copy email
(() => {
  const b = document.getElementById('copy'); if (!navigator.clipboard) return; b.hidden = false; let t;
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Copy didn’t work'; } clearTimeout(t); t = setTimeout(() => b.textContent = 'Copy email', 1800); });
})();
// The BMS cover follows the same admin setting as the project page
fetch('boards/settings.json?t=' + Date.now()).then(r => r.json()).then(s => { if (s.view === 'full') document.getElementById('bmscover').src = 'boards/cover.jpg'; }).catch(() => {});
// "Write to me": many computers have no email app, so offer webmail there. Phones open their mail app directly.
(() => {
  const b = document.querySelector('#contact .actions a[href^="mailto:"]'); if (!b || matchMedia('(pointer: coarse)').matches) return;
  const box = document.createElement('p'); box.className = 'actions via'; box.id = 'via'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Choose how to write');
  const to = b.getAttribute('href').slice(7).split('?')[0], q = encodeURIComponent(to);
  [['Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + q], ['Outlook', 'https://outlook.live.com/mail/0/deeplink/compose?to=' + q], ['Email app', 'mailto:' + to]].forEach(([t, u]) => {
    const a = document.createElement('a'); a.className = 'btn line'; a.textContent = t; a.href = u; if (u.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } box.append(a);
  });
  b.closest('.actions').after(box); b.setAttribute('role', 'button'); b.setAttribute('aria-controls', 'via'); b.setAttribute('aria-expanded', 'false');
  const toggle = ev => { ev.preventDefault(); box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden); };
  b.addEventListener('click', toggle); b.addEventListener('keydown', ev => { if (ev.key === ' ') toggle(ev); });
})();
