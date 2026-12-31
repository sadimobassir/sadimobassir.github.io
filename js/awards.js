// Results circuit board: pick a part and a signal runs along its trace to the chip.
(() => {
  const pcb = document.querySelector('.pcb'), parts = [...pcb.querySelectorAll('.part')], tr = [...pcb.querySelectorAll('.tr path')], sig = [...pcb.querySelectorAll('.sig path')], mcu = pcb.querySelector('.mcu');
  const box = document.querySelector('.award'), name = box.querySelector('strong'), text = box.querySelector('span'), open = document.getElementById('open'), legend = document.querySelector('.legend'), items = [...document.querySelectorAll('#results li')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let at = 0, kind = '', auto = !still, seen = false;
  const pool = () => parts.map((_, i) => i).filter(i => !kind || parts[i].dataset.k === kind);
  function show(i) {
    at = i; const p = parts[i], d = p.dataset;
    [parts, tr, sig, items].forEach(set => set.forEach((n, k) => n.classList.toggle('on', k === i)));
    name.textContent = d.rank; text.textContent = d.name; mcu.dataset.k = box.dataset.k = d.k; mcu.children[0].textContent = p.textContent; mcu.children[1].textContent = d.year;
    open.hidden = !d.cert; if (d.cert) open.href = '#' + d.cert;
  }
  function step(n) { const l = pool(), i = l.indexOf(at); show(l[(i + n + l.length) % l.length]); }
  const mine = () => { auto = false; box.querySelector('p').setAttribute('aria-live', 'polite'); };
  parts.forEach((p, i) => { p.addEventListener('click', () => { mine(); if (kind && p.dataset.k !== kind) light(''); show(i); }); p.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') { mine(); show(i); } }); p.addEventListener('focus', () => { if (p.matches(':focus-visible')) { mine(); show(i); } }); });
  box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => { mine(); step(+b.dataset.step); }));
  function light(k) { kind = k; legend.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); [parts, tr].forEach(set => set.forEach((n, i) => n.classList.toggle('dim', !!k && parts[i].dataset.k !== k))); if (k && parts[at].dataset.k !== k) show(pool()[0]); }
  legend.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { mine(); light(kind === b.dataset.k ? '' : b.dataset.k); } });
  box.hidden = legend.hidden = false; if (auto) box.querySelector('p').setAttribute('aria-live', 'off'); show(0);
  // Until someone takes over, the board steps through the results by itself.
  new IntersectionObserver(([en]) => seen = en.isIntersecting).observe(pcb);
  setInterval(() => { if (auto && seen && !document.hidden) step(1); }, 2800);
  const hero = document.getElementById('awards');
  if (!still && matchMedia('(hover: hover)').matches) { hero.addEventListener('pointermove', ev => { const r = pcb.parentElement.getBoundingClientRect(); pcb.style.setProperty('--ry', Math.max(-1, Math.min(1, (ev.clientX - r.left) / r.width - .5)) * 13 + 'deg'); pcb.style.setProperty('--rx', Math.max(-1, Math.min(1, .5 - (ev.clientY - r.top) / r.height)) * 11 + 'deg'); }); hero.addEventListener('pointerleave', () => { pcb.style.removeProperty('--rx'); pcb.style.removeProperty('--ry'); }); }

  // Result filter
  const bar = document.getElementById('kinds'); bar.hidden = false;
  bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; bar.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); const go = () => items.forEach(l => l.hidden = !!b.dataset.f && l.dataset.k !== b.dataset.f); document.startViewTransition && !still ? document.startViewTransition(go) : go(); });
  // Going to a certificate must not land on one hidden by the search box
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'), q = document.getElementById('q'); if (a && q?.value) { q.value = ''; q.dispatchEvent(new Event('input')); } }, true);
})();
